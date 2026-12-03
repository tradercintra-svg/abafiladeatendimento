import { describe, expect, it } from "vitest";
import {
  ageFromBirth,
  birthFromAge,
  formatAge,
  parseTags,
  estimateWait,
  friendlyDbError,
  isProfileComplete,
  isValidCpf,
  isWalkInEmail,
  maskCpf,
  maskEmail,
  onlyDigits,
  SERVICES,
  STATUS_LABEL,
  WALK_IN_EMAIL_DOMAIN,
} from "./queue";
import { authErrorMessage } from "./auth-errors";
import { buildSlipHtml, escapeHtml } from "./print-ticket";
import { profileSchema } from "./tutor.functions";

describe("regras da fila", () => {
  it("estima 15 min por pessoa na frente", () => {
    expect(estimateWait(3, 15)).toBe(45);
    expect(estimateWait(0, 15)).toBe(0);
  });
  it("prefixos de senha", () => {
    expect(SERVICES.consulta.prefix).toBe("VET");
    expect(SERVICES.vacinacao.prefix).toBe("VAC");
    expect(SERVICES.castracao.prefix).toBe("CAS");
  });
  it("tem rótulo para todos os status", () => {
    expect(Object.keys(STATUS_LABEL).sort()).toEqual([
      "called",
      "cancelled",
      "done",
      "no_show",
      "waiting",
    ]);
  });
});

describe("CPF", () => {
  it("valida CPF pelos dígitos verificadores", () => {
    expect(isValidCpf("529.982.247-25")).toBe(true);
    expect(isValidCpf("52998224725")).toBe(true);
    expect(isValidCpf("111.111.111-11")).toBe(false);
    expect(isValidCpf("123.456.789-00")).toBe(false);
    expect(isValidCpf("529.982.247-2")).toBe(false);
    expect(isValidCpf("")).toBe(false);
  });
  it("normaliza o CPF para somente dígitos, igual em qualquer formato (base da regra de duplicidade)", () => {
    expect(onlyDigits("529.982.247-25")).toBe("52998224725");
    expect(onlyDigits(maskCpf("52998224725"))).toBe(onlyDigits("529.982.247-25"));
  });
  it("aplica a máscara", () => {
    expect(maskCpf("52998224725")).toBe("529.982.247-25");
    expect(maskCpf("529982")).toBe("529.982");
  });
});

describe("duplicidade de CPF", () => {
  it("traduz a violação de unicidade do CPF", () => {
    expect(
      friendlyDbError({
        code: "23505",
        message: 'duplicate key value violates unique constraint "tutors_cpf_key"',
      }),
    ).toBe("Este CPF já possui cadastro.");
  });
  it("traduz outras violações e falta de permissão", () => {
    expect(friendlyDbError({ code: "23505", message: "duplicate key" })).toBe(
      "Já existe um registro com esses dados.",
    );
    expect(friendlyDbError({ code: "42501", message: "x" })).toBe(
      "Você não tem permissão para fazer isso.",
    );
    expect(friendlyDbError(null)).toBe("Erro inesperado");
  });
  it("mascara o e-mail da conta que já usa o CPF", () => {
    expect(maskEmail("joao@gmail.com")).toBe("jo***@gmail.com");
    expect(maskEmail("a@x.com")).toBe("a***@x.com");
    expect(maskEmail("sem-arroba")).toBe("***");
    expect(maskEmail("maria.silva@empresa.com.br")).not.toContain("silva");
  });
  it("reconhece o e-mail de cadastro presencial", () => {
    expect(isWalkInEmail(`52998224725@${WALK_IN_EMAIL_DOMAIN}`)).toBe(true);
    expect(isWalkInEmail("joao@gmail.com")).toBe(false);
    expect(isWalkInEmail(null)).toBe(false);
  });
});

describe("perfil do tutor", () => {
  const ok = {
    name: "Maria Souza",
    cpf: "52998224725",
    phone: "(17) 99999-9999",
    cep: "14780-000",
    street: "Rua A",
    number: "10",
    neighborhood: "Centro",
    doc_path: "uid/documento.jpg",
  };
  it("só está completo com todos os dados e o documento", () => {
    expect(isProfileComplete(ok)).toBe(true);
    expect(isProfileComplete({ ...ok, doc_path: null })).toBe(false);
    expect(isProfileComplete({ ...ok, name: "  " })).toBe(false);
    expect(isProfileComplete({ ...ok, cpf: "11111111111" })).toBe(false);
    expect(isProfileComplete(null)).toBe(false);
  });
  it("valida o cadastro no servidor", () => {
    const base = { ...ok, cpf: "529.982.247-25" };
    expect(profileSchema.safeParse(base).success).toBe(true);
    expect(profileSchema.safeParse({ ...base, cpf: "111.111.111-11" }).success).toBe(false);
    expect(profileSchema.safeParse({ ...base, cep: "14780000" }).success).toBe(false);
    expect(profileSchema.safeParse({ ...base, doc_path: "" }).success).toBe(false);
  });
});

describe("mensagens de login", () => {
  it("traduz erros do Supabase Auth", () => {
    expect(authErrorMessage("Invalid login credentials")).toBe("E-mail ou senha incorretos.");
    expect(authErrorMessage("User already registered")).toContain("já tem conta");
    expect(authErrorMessage("Token has expired or is invalid")).toContain("Código inválido");
    expect(authErrorMessage("email rate limit exceeded")).toContain("Muitas tentativas");
    expect(authErrorMessage(undefined)).toContain("Tente novamente");
  });
});

describe("idade do animal", () => {
  const hoje = new Date(2026, 10, 25); // 25/11/2026
  it("calcula anos e meses completos a partir do nascimento", () => {
    expect(ageFromBirth("2024-05-10", hoje)).toEqual({ years: 2, months: 6 });
    expect(ageFromBirth("2026-11-01", hoje)).toEqual({ years: 0, months: 0 });
    expect(ageFromBirth("2025-11-26", hoje)).toEqual({ years: 0, months: 11 });
  });
  it("recusa datas vazias, inválidas ou futuras", () => {
    expect(ageFromBirth("", hoje)).toBeNull();
    expect(ageFromBirth(null, hoje)).toBeNull();
    expect(ageFromBirth("10/05/2024", hoje)).toBeNull();
    expect(ageFromBirth("2027-01-01", hoje)).toBeNull();
  });
  it("gera uma data aproximada a partir da idade informada", () => {
    expect(birthFromAge(2, 6, hoje)).toBe("2024-05-01");
    expect(birthFromAge(0, 3, hoje)).toBe("2026-08-01");
    expect(birthFromAge(1, 0, hoje)).toBe("2025-11-01");
  });
  it("a idade informada volta como a mesma idade", () => {
    expect(ageFromBirth(birthFromAge(3, 4, hoje), hoje)).toEqual({ years: 3, months: 4 });
  });
  it("escreve a idade em português", () => {
    expect(formatAge("2024-05-10")).toMatch(/ano/);
    expect(formatAge("")).toBe("");
  });
});

describe("marcações", () => {
  it("separa por vírgula, tira espaços e repetidos, limita a 10", () => {
    expect(parseTags("vip, urgente ,VIP")).toEqual(["vip", "urgente"]);
    expect(parseTags("")).toEqual([]);
    expect(parseTags(" , ,")).toEqual([]);
    expect(parseTags(Array.from({ length: 15 }, (_, i) => `t${i}`).join(","))).toHaveLength(10);
  });
});

describe("cadastro completo do tutor", () => {
  const base = {
    name: "Maria Souza",
    cpf: "529.982.247-25",
    phone: "(17) 99999-9999",
    cep: "14780-000",
    street: "Rua A",
    number: "10",
    neighborhood: "Centro",
    doc_path: "uid/documento.jpg",
  };
  it("aceita os campos novos quando vêm preenchidos ou vazios", () => {
    expect(
      profileSchema.safeParse({
        ...base,
        birth_date: "1990-05-10",
        rg: "12.345.678-9",
        notes: "ok",
        referral_id: "",
      }).success,
    ).toBe(true);
    expect(profileSchema.safeParse({ ...base, birth_date: "" }).success).toBe(true);
  });
  it("recusa nascimento futuro ou mal formatado", () => {
    expect(profileSchema.safeParse({ ...base, birth_date: "2999-01-01" }).success).toBe(false);
    expect(profileSchema.safeParse({ ...base, birth_date: "10/05/1990" }).success).toBe(false);
  });
  it("recusa observação longa demais e catálogo que não é um id", () => {
    expect(profileSchema.safeParse({ ...base, notes: "x".repeat(1001) }).success).toBe(false);
    expect(profileSchema.safeParse({ ...base, referral_id: "abc" }).success).toBe(false);
  });
});

describe("comprovante de senha impresso", () => {
  const data = {
    code: "VET-007",
    tutorName: "Maria <b>Souza</b> & Filhos",
    animalName: 'Rex "o grande"',
    serviceLabel: "Consulta",
    createdAt: new Date(2026, 11, 2, 9, 30),
    ahead: 3,
    waitMinutes: 45,
  };
  it("escapa o que vem do cadastro, para não virar HTML na impressão", () => {
    expect(escapeHtml("<script>alert('x')</script>")).toBe(
      "&lt;script&gt;alert(&#39;x&#39;)&lt;/script&gt;",
    );
    const html = buildSlipHtml(data);
    expect(html).not.toContain("<b>Souza</b>");
    expect(html).toContain("Maria &lt;b&gt;Souza&lt;/b&gt; &amp; Filhos");
    expect(html).toContain("Rex &quot;o grande&quot;");
  });
  it("mostra o código, quantas pessoas estão na frente e a espera", () => {
    const html = buildSlipHtml(data);
    expect(html).toContain("VET-007");
    expect(html).toContain("<b>3</b>");
    expect(html).toContain("45 min");
  });
  it("avisa quando é o próximo e omite a fila quando não se sabe", () => {
    expect(buildSlipHtml({ ...data, ahead: 0 })).toContain("próximo a ser chamado");
    expect(buildSlipHtml({ ...data, ahead: null, waitMinutes: null })).not.toContain(
      "Pessoas na sua frente",
    );
  });
});
