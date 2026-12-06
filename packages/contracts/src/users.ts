export const actions = [
  "Consultar",
  "Incluir",
  "Alterar",
  "Inativar",
  "Redefinir senhas",
  "Delegar",
] as const;
export const profiles = ["Gerente", "Colaborador", "Auditor"];
export interface Member {
  id: number;
  login: string;
  name: string;
  email: string;
  role: string;
  active: number;
  forced: number;
  created: number | null;
  accessed: number | null;
  grants: string[];
}

export function passwordIssue(password: unknown, confirmation: unknown) {
  if (
    typeof password !== "string" ||
    password.length < 6 ||
    password.length > 128
  )
    return "Use uma senha de 6 a 128 caracteres.";
  if (password !== confirmation)
    return "A confirmação não coincide com a senha.";
  return "";
}
export const profileLabel = (role: string) =>
  role === "superadministrador" ? "Administrador" : role;
export const actionLabel = (action: string) =>
  action === "Delegar"
    ? "Delegar permissões"
    : action === "Redefinir senhas"
      ? action
      : (action === "Incluir" ? "Cadastrar" : action) + " usuários";
