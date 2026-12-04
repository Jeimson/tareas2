import { NextRequest, NextResponse } from "next/server";
import { validateUpdateTaskPayload } from "@/lib/task-validation";
import { deleteTask, getTaskById, updateTask } from "@/lib/tasks-store";
import type {
  ApiErrorResponse,
  DeleteTaskResponse,
  TaskResponse,
} from "@/types/task";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(
  _request: NextRequest,
  context: RouteContext
): Promise<NextResponse<TaskResponse | ApiErrorResponse>> {
  const { id } = await context.params;
  const trimmedId = id?.trim();

  if (!trimmedId) {
    return NextResponse.json<ApiErrorResponse>(
      { error: "El identificador de la tarea es obligatorio." },
      { status: 400 }
    );
  }

  try {
    const task = await getTaskById(trimmedId);
    if (!task) {
      return NextResponse.json<ApiErrorResponse>(
        { error: "Tarea no encontrada." },
        { status: 404 }
      );
    }

    return NextResponse.json<TaskResponse>({ task }, { status: 200 });
  } catch (error) {
    console.error(`[GET /api/tasks/${trimmedId}] Error al obtener:`, error);
    return NextResponse.json<ApiErrorResponse>(
      { error: "Error interno al obtener la tarea." },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  context: RouteContext
): Promise<NextResponse<TaskResponse | ApiErrorResponse>> {
  const { id } = await context.params;
  const trimmedId = id?.trim();

  if (!trimmedId) {
    return NextResponse.json<ApiErrorResponse>(
      { error: "El identificador de la tarea es obligatorio." },
      { status: 400 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json<ApiErrorResponse>(
      { error: "El cuerpo de la solicitud no es un JSON válido." },
      { status: 400 }
    );
  }

  const validation = validateUpdateTaskPayload(body);
  if (!validation.ok) {
    return NextResponse.json<ApiErrorResponse>(
      { error: validation.error },
      { status: 400 }
    );
  }

  try {
    const task = await updateTask(trimmedId, validation.data);
    if (!task) {
      return NextResponse.json<ApiErrorResponse>(
        { error: "Tarea no encontrada." },
        { status: 404 }
      );
    }

    return NextResponse.json<TaskResponse>({ task }, { status: 200 });
  } catch (error) {
    console.error(`[PATCH /api/tasks/${trimmedId}] Error al actualizar:`, error);
    return NextResponse.json<ApiErrorResponse>(
      { error: "Error interno al actualizar la tarea." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: RouteContext
): Promise<NextResponse<DeleteTaskResponse | ApiErrorResponse>> {
  const { id } = await context.params;
  const trimmedId = id?.trim();

  if (!trimmedId) {
    return NextResponse.json<ApiErrorResponse>(
      { error: "El identificador de la tarea es obligatorio." },
      { status: 400 }
    );
  }

  try {
    const deleted = await deleteTask(trimmedId);
    if (!deleted) {
      return NextResponse.json<ApiErrorResponse>(
        { error: "Tarea no encontrada." },
        { status: 404 }
      );
    }

    return NextResponse.json<DeleteTaskResponse>(
      { deleted: true, id: trimmedId },
      { status: 200 }
    );
  } catch (error) {
    console.error(`[DELETE /api/tasks/${trimmedId}] Error al eliminar:`, error);
    return NextResponse.json<ApiErrorResponse>(
      { error: "Error interno al eliminar la tarea." },
      { status: 500 }
    );
  }
}
