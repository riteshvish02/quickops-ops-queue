export function jsonError(
  status: number,
  code: string,
  message: string,
  fields?: Record<string, string>,
) {
  return Response.json({ error: { code, message, ...(fields && { fields }) } }, { status });
}

export function serverError(err: unknown) {
  console.error(err);
  return jsonError(500, "internal_error", "Something went wrong on the server");
}
