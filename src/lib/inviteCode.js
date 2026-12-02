// Código de convite: maiúsculas, sem espaços. Os hífens mantêm-se (PK-URJM).
// A base de dados compara sem hífens e sem maiúsculas, por isso "pkurjm" também serve.
export const normalizeInviteCode = (value) =>
  String(value ?? '').toUpperCase().replace(/\s+/g, '');
