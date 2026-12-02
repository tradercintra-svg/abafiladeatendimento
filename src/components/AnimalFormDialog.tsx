import { useEffect, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Cat, Dog, ImagePlus, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { CatalogSelect } from "@/components/CatalogSelect";
import { todayISO } from "@/components/TutorFields";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { itemsOf, useCatalog } from "@/lib/catalog";
import {
  ageFromBirth,
  birthFromAge,
  friendlyDbError,
  maskCpf,
  parseTags,
  SEX_LABEL,
  type Species,
} from "@/lib/queue";
import { cn } from "@/lib/utils";

export type TutorOption = { id: string; name: string | null; cpf: string };

const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];
const MAX_PHOTO = 5 * 1024 * 1024;
const NONE = "__none__";

type Tri = "" | "sim" | "nao";
const triFrom = (v: boolean | null | undefined): Tri =>
  v === true ? "sim" : v === false ? "nao" : "";
const triTo = (v: Tri): boolean | null => (v === "sim" ? true : v === "nao" ? false : null);

function TriSelect({
  label,
  value,
  onChange,
  yes = "Sim",
  no = "Não",
}: {
  label: string;
  value: Tri;
  onChange: (v: Tri) => void;
  yes?: string;
  no?: string;
}) {
  return (
    <div className="grid gap-1.5">
      <Label>{label}</Label>
      <Select value={value || NONE} onValueChange={(v) => onChange(v === NONE ? "" : (v as Tri))}>
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={NONE}>Não informado</SelectItem>
          <SelectItem value="sim">{yes}</SelectItem>
          <SelectItem value="nao">{no}</SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}

/**
 * Criar ou editar um animal, com os mesmos campos do sistema da ABA.
 * `staff` libera os campos internos (situação e marcações) e o botão "+" das listas.
 */
export function AnimalFormDialog({
  open,
  onOpenChange,
  animal,
  tutorId,
  tutorOptions,
  onSaved,
  staff = false,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  animal: Tables<"animals"> | null;
  tutorId?: string;
  tutorOptions?: TutorOption[];
  onSaved: () => void;
  staff?: boolean;
}) {
  const qc = useQueryClient();
  const catalog = useCatalog();
  const [owner, setOwner] = useState("");
  const [name, setName] = useState("");
  const [species, setSpecies] = useState<Species>("cao");
  const [active, setActive] = useState(true);
  const [weight, setWeight] = useState("");
  const [birth, setBirth] = useState("");
  const [ageY, setAgeY] = useState("");
  const [ageM, setAgeM] = useState("");
  const [sex, setSex] = useState<"" | "macho" | "femea">("");
  const [neutered, setNeutered] = useState<Tri>("");
  const [breedId, setBreedId] = useState("");
  const [coatId, setCoatId] = useState("");
  const [sizeId, setSizeId] = useState("");
  const [originId, setOriginId] = useState("");
  const [microchip, setMicrochip] = useState("");
  const [animalRg, setAnimalRg] = useState("");
  const [pedigree, setPedigree] = useState<Tri>("");
  const [pedigreeNumber, setPedigreeNumber] = useState("");
  const [notes, setNotes] = useState("");
  const [tags, setTags] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const applyBirth = (b: string) => {
    setBirth(b);
    const a = ageFromBirth(b);
    setAgeY(a ? String(a.years) : "");
    setAgeM(a ? String(a.months) : "");
  };
  const applyAge = (y: string, m: string) => {
    setAgeY(y);
    setAgeM(m);
    if (y === "" && m === "") {
      setBirth("");
      return;
    }
    setBirth(birthFromAge(Number(y) || 0, Number(m) || 0));
  };

  useEffect(() => {
    if (!open) return;
    setOwner(animal?.tutor_id ?? tutorId ?? "");
    setName(animal?.name ?? "");
    setSpecies((animal?.species as Species) ?? "cao");
    setActive(animal?.active ?? true);
    setWeight(animal?.weight_kg != null ? String(animal.weight_kg) : "");
    applyBirth(animal?.birth_date ?? "");
    setSex((animal?.sex as "" | "macho" | "femea") ?? "");
    setNeutered(triFrom(animal?.neutered));
    setBreedId(animal?.breed_id ?? "");
    setCoatId(animal?.coat_id ?? "");
    setSizeId(animal?.size_id ?? "");
    setOriginId(animal?.origin_id ?? "");
    setMicrochip(animal?.microchip ?? "");
    setAnimalRg(animal?.animal_rg ?? "");
    setPedigree(triFrom(animal?.has_pedigree));
    setPedigreeNumber(animal?.pedigree_number ?? "");
    setNotes(animal?.notes ?? "");
    setTags((animal?.tags ?? []).join(", "));
    setPhoto(null);
    setPhotoPreview(null);
  }, [open, animal, tutorId]);

  useEffect(
    () => () => {
      if (photoPreview) URL.revokeObjectURL(photoPreview);
    },
    [photoPreview],
  );

  const currentPhoto = useQuery({
    queryKey: ["animal-photo", animal?.photo_path],
    enabled: open && !!animal?.photo_path,
    queryFn: async () =>
      (await supabase.storage.from("animal-photos").createSignedUrl(animal!.photo_path!, 600)).data
        ?.signedUrl ?? null,
  });

  function pickPhoto(fl: File | undefined) {
    if (!fl) return;
    if (fl.size > MAX_PHOTO) {
      toast.error("A foto deve ter até 5 MB");
      return;
    }
    if (!PHOTO_TYPES.includes(fl.type)) {
      toast.error("Envie uma imagem (JPG, PNG ou WebP)");
      return;
    }
    setPhoto(fl);
    setPhotoPreview(URL.createObjectURL(fl));
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (name.trim().length < 1) {
      toast.error("Informe o nome do animal");
      return;
    }
    if (!owner) {
      toast.error("Escolha o tutor");
      return;
    }
    const w = weight.trim() === "" ? null : Number(weight.replace(",", "."));
    if (w !== null && (Number.isNaN(w) || w < 0 || w > 200)) {
      toast.error("Peso inválido (0 a 200 kg)");
      return;
    }
    if (birth && birth > todayISO()) {
      toast.error("A data de nascimento não pode ser futura");
      return;
    }

    const row = {
      name: name.trim(),
      species,
      tutor_id: owner,
      weight_kg: w,
      birth_date: birth || null,
      sex: sex || null,
      neutered: triTo(neutered),
      breed_id: breedId || null,
      coat_id: coatId || null,
      size_id: sizeId || null,
      origin_id: originId || null,
      microchip: microchip.trim() || null,
      animal_rg: animalRg.trim() || null,
      has_pedigree: triTo(pedigree),
      pedigree_number: pedigree === "sim" ? pedigreeNumber.trim() || null : null,
      notes: notes.trim() || null,
      ...(staff ? { active, tags: parseTags(tags) } : {}),
    };

    setBusy(true);
    try {
      const res = animal
        ? await supabase.from("animals").update(row).eq("id", animal.id).select("id").single()
        : await supabase.from("animals").insert(row).select("id").single();
      if (res.error) throw new Error(friendlyDbError(res.error));
      const id = res.data.id;

      if (photo) {
        const { data: t } = await supabase
          .from("tutors")
          .select("user_id")
          .eq("id", owner)
          .single();
        if (!t) throw new Error("Animal salvo, mas não foi possível enviar a foto");
        const ext = photo.type.split("/")[1] ?? "jpg";
        const path = `${t.user_id}/${id}.${ext}`;
        const up = await supabase.storage
          .from("animal-photos")
          .upload(path, photo, { contentType: photo.type, upsert: true });
        if (up.error) throw new Error("Animal salvo, mas a foto não foi enviada");
        const { error } = await supabase.from("animals").update({ photo_path: path }).eq("id", id);
        if (error) throw new Error("Animal salvo, mas a foto não foi vinculada");
        await qc.invalidateQueries({ queryKey: ["animal-photo"] });
      }
      toast.success(animal ? "Animal atualizado" : "Animal cadastrado");
      onOpenChange(false);
      onSaved();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível salvar");
    } finally {
      setBusy(false);
    }
  }

  const shownPhoto = photoPreview ?? currentPhoto.data ?? null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{animal ? "Editar animal" : "Novo animal"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-4">
          {staff && (
            <label className="flex items-center justify-between rounded-2xl bg-muted p-3 text-sm font-medium">
              Cadastro {active ? "ativo" : "inativo"}
              <Switch checked={active} onCheckedChange={setActive} aria-label="Cadastro ativo" />
            </label>
          )}

          <div className="flex items-center gap-4">
            <div className="flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border bg-muted text-muted-foreground">
              {shownPhoto ? (
                <img src={shownPhoto} alt="Foto do animal" className="size-full object-cover" />
              ) : species === "gato" ? (
                <Cat className="size-8" />
              ) : (
                <Dog className="size-8" />
              )}
            </div>
            <label className="flex cursor-pointer items-center gap-2 rounded-2xl border-2 border-dashed border-primary/40 px-4 py-3 text-sm font-medium text-primary hover:bg-muted">
              <ImagePlus className="size-5" /> {shownPhoto ? "Trocar foto" : "Escolher imagem"}
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => pickPhoto(e.target.files?.[0])}
              />
            </label>
          </div>

          {tutorOptions && (
            <div className="grid gap-1.5">
              <Label>Tutor</Label>
              <Select value={owner} onValueChange={setOwner}>
                <SelectTrigger>
                  <SelectValue placeholder="Escolha o tutor" />
                </SelectTrigger>
                <SelectContent className="max-h-72">
                  {tutorOptions.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.name ?? "Sem nome"} · {maskCpf(t.cpf)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="grid gap-1.5">
            <Label htmlFor="an-name">Nome do paciente *</Label>
            <Input
              id="an-name"
              value={name}
              maxLength={60}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            {(
              [
                ["cao", "Cão", Dog],
                ["gato", "Gato", Cat],
              ] as const
            ).map(([v, l, Icon]) => (
              <button
                type="button"
                key={v}
                aria-pressed={species === v}
                onClick={() => {
                  setSpecies(v);
                  setBreedId("");
                }}
                className={cn(
                  "flex items-center justify-center gap-2 rounded-2xl border-2 p-3 font-semibold transition",
                  species === v
                    ? "border-primary bg-secondary text-secondary-foreground"
                    : "border-border",
                )}
              >
                <Icon className="size-5" /> {l}
              </button>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="grid gap-1.5">
              <Label htmlFor="an-weight">Peso (kg)</Label>
              <Input
                id="an-weight"
                inputMode="decimal"
                value={weight}
                onChange={(e) => setWeight(e.target.value.replace(/[^0-9.,]/g, ""))}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="an-ay">Idade (anos)</Label>
              <Input
                id="an-ay"
                inputMode="numeric"
                value={ageY}
                onChange={(e) => applyAge(e.target.value.replace(/\D/g, "").slice(0, 2), ageM)}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="an-am">Idade (meses)</Label>
              <Input
                id="an-am"
                inputMode="numeric"
                value={ageM}
                onChange={(e) => applyAge(ageY, e.target.value.replace(/\D/g, "").slice(0, 2))}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="an-birth">Data de nascimento</Label>
              <Input
                id="an-birth"
                type="date"
                max={todayISO()}
                value={birth}
                onChange={(e) => applyBirth(e.target.value)}
              />
            </div>
            <div className="grid gap-1.5">
              <Label>Sexo</Label>
              <Select
                value={sex || NONE}
                onValueChange={(v) => setSex(v === NONE ? "" : (v as "macho" | "femea"))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>Não informado</SelectItem>
                  <SelectItem value="macho">{SEX_LABEL.macho}</SelectItem>
                  <SelectItem value="femea">{SEX_LABEL.femea}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <TriSelect
            label="Esterilização"
            value={neutered}
            onChange={setNeutered}
            yes="Castrado(a)"
            no="Não castrado(a)"
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <CatalogSelect
              label="Raça"
              kind="breed"
              species={species}
              canAdd={staff}
              value={breedId}
              onChange={setBreedId}
              items={itemsOf(catalog.data, "breed", species, breedId)}
            />
            <CatalogSelect
              label="Pelagem"
              kind="coat"
              canAdd={staff}
              value={coatId}
              onChange={setCoatId}
              items={itemsOf(catalog.data, "coat", null, coatId)}
            />
            <CatalogSelect
              label="Porte"
              kind="size"
              canAdd={staff}
              value={sizeId}
              onChange={setSizeId}
              items={itemsOf(catalog.data, "size", null, sizeId)}
            />
            <CatalogSelect
              label="Origem"
              kind="origin"
              canAdd={staff}
              value={originId}
              onChange={setOriginId}
              items={itemsOf(catalog.data, "origin", null, originId)}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="an-chip">Chip</Label>
              <Input
                id="an-chip"
                maxLength={40}
                value={microchip}
                onChange={(e) => setMicrochip(e.target.value)}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="an-rg">RG do animal</Label>
              <Input
                id="an-rg"
                maxLength={40}
                value={animalRg}
                onChange={(e) => setAnimalRg(e.target.value)}
              />
            </div>
            <TriSelect label="Possui pedigree?" value={pedigree} onChange={setPedigree} />
            <div className="grid gap-1.5">
              <Label htmlFor="an-ped">Número do pedigree</Label>
              <Input
                id="an-ped"
                maxLength={40}
                disabled={pedigree !== "sim"}
                value={pedigreeNumber}
                onChange={(e) => setPedigreeNumber(e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="an-notes">Observações</Label>
            <Textarea
              id="an-notes"
              rows={3}
              maxLength={1000}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          {staff && (
            <div className="grid gap-1.5">
              <Label htmlFor="an-tags">Marcações (separe por vírgula)</Label>
              <Input
                id="an-tags"
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                placeholder="ex.: agressivo, resgatado"
              />
              <span className="text-xs text-muted-foreground">Visíveis só para a equipe.</span>
            </div>
          )}

          <Button type="submit" disabled={busy}>
            {busy && <Loader2 className="animate-spin" />} Salvar
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
