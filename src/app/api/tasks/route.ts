import { NextRequest, NextResponse } from "next/server";
import {
  isValidCategory,
  isValidStatusFilter,
  TASK_STATUS_FILTERS,
  validateCreateTaskPayload,
  type TaskStatusFilter,
} from "@/lib/task-validation";
import { createTask, listTasks } from "@/lib/tasks-store";
import {
  TASK_CATEGORIES,
  type ApiErrorResponse,
  type TaskCategory,
  type TaskResponse,
  type TasksListResponse,
} from "@/types/task";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest
): Promise<NextResponse<TasksListResponse | ApiErrorResponse>> {
  try {
    const { searchParams } = request.nextUrl;
    const categoryParam = searchParams.get("category");
    const statusParam = searchParams.get("status");

    let category: TaskCategory | undefined;
    if (categoryParam !== null && categoryParam !== "") {
      if (!isValidCategory(categoryParam)) {
        return NextResponse.json<ApiErrorResponse>(
          {
            error: `Categoría inválida. Valores permitidos: ${TASK_CATEGORIES.join(", ")}.`,
          },
          { status: 400 }
        );
      }
      category = categoryParam;
    }

    let status: TaskStatusFilter | undefined;
    if (statusParam !== null && statusParam !== "") {
      if (!isValidStatusFilter(statusParam)) {
        return NextResponse.json<ApiErrorResponse>(
          {
            error: `Estado inválido. Valores permitidos: ${TASK_STATUS_FILTERS.join(", ")}.`,
          },
          { status: 400 }
        );
      }
      status = statusParam;
    }

    const tasks = await listTasks({ category, status });
    return NextResponse.json<TasksListResponse>(
      { tasks },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
        },
      }
    );
  } catch (error) {
    console.error("[GET /api/tasks] Error al obtener tareas:", error);
    return NextResponse.json<ApiErrorResponse>(
      { error: "Error interno al obtener las tareas." },
      { status: 500 }
    );
  }
}

export async function POST(
  request: NextRequest
): Promise<NextResponse<TaskResponse | ApiErrorResponse>> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json<ApiErrorResponse>(
      { error: "El cuerpo de la solicitud no es un JSON válido." },
      { status: 400 }
    );
  }

  const validation = validateCreateTaskPayload(body);
  if (!validation.ok) {
    return NextResponse.json<ApiErrorResponse>(
      { error: validation.error },
      { status: 400 }
    );
  }

  try {
    const task = await createTask(validation.data);
    return NextResponse.json<TaskResponse>({ task }, { status: 201 });
  } catch (error) {
    console.error("[POST /api/tasks] Error al crear tarea:", error);
    return NextResponse.json<ApiErrorResponse>(
      { error: "Error interno al crear la tarea." },
      { status: 500 }
    );
  }
}
