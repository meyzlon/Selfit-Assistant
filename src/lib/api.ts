import { NextResponse } from "next/server";

export function badRequest(message: string) {
  return NextResponse.json({ error: message }, { status: 400 });
}

export function unauthorized() {
  return NextResponse.json({ error: "Nao autenticado." }, { status: 401 });
}

export function forbidden(message = "Sem permissao para esta acao.") {
  return NextResponse.json({ error: message }, { status: 403 });
}

export function notFound(message = "Recurso nao encontrado.") {
  return NextResponse.json({ error: message }, { status: 404 });
}
