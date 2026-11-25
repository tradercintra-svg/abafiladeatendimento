import { describe, expect, it } from "vitest";
import {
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
