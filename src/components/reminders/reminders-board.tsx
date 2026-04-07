"use client";

import {
  BellRing,
  CalendarClock,
  CheckCircle2,
  Clock3,
  Loader2,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { formatDate } from "@/lib/format";

type ReminderItem = {
  id: string;
  title: string;
  notes: string;
  taskDate: string;
  startTime: string;
  endTime: string;
  remindAt: string;
  isDone: boolean;
  createdAt: string;
  updatedAt: string;
};

type ReminderFormState = {
  title: string;
  notes: string;
  taskDate: string;
  startTime: string;
  endTime: string;
  remindAt: string;
};

type RemindersBoardProps = {
  initialDateKey: string;
};

function formatReminderDateTime(value: string) {
  if (!value) return "-";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "-";
  return parsed.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function RemindersBoard({ initialDateKey }: RemindersBoardProps) {
  const [viewMode, setViewMode] = useState<"day" | "all">("day");
  const [selectedDate, setSelectedDate] = useState(initialDateKey);
  const [reminders, setReminders] = useState<ReminderItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | "unsupported"
  >("unsupported");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<ReminderFormState>({
    title: "",
    notes: "",
    taskDate: initialDateKey,
    startTime: "",
    endTime: "",
    remindAt: "",
  });
  const notifiedIdsRef = useRef(new Set<string>());

  useEffect(() => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setNotificationPermission("unsupported");
      return;
    }
    setNotificationPermission(Notification.permission);
  }, []);

  const sortedReminders = useMemo(
    () =>
      [...reminders].sort((a, b) => {
        const dateA = a.taskDate || "9999-12-31";
        const dateB = b.taskDate || "9999-12-31";
        if (dateA !== dateB) return dateA.localeCompare(dateB);

        const timeA = a.startTime || "99:99";
        const timeB = b.startTime || "99:99";
        if (timeA !== timeB) return timeA.localeCompare(timeB);

        return a.createdAt.localeCompare(b.createdAt);
      }),
    [reminders],
  );

  const loadReminders = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const query =
        viewMode === "day"
          ? `?date=${encodeURIComponent(selectedDate)}`
          : "";
      const response = await fetch(`/api/reminders${query}`);
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(payload.error ?? "Falha ao carregar lembretes.");
        return;
      }
      setReminders(payload.reminders ?? []);
    } catch {
      setError("Erro de conexao ao carregar lembretes.");
    } finally {
      setIsLoading(false);
    }
  }, [selectedDate, viewMode]);

  useEffect(() => {
    loadReminders();
  }, [loadReminders]);

  useEffect(() => {
    const activeIds = new Set(reminders.map((item) => item.id));
    for (const id of notifiedIdsRef.current) {
      if (!activeIds.has(id)) {
        notifiedIdsRef.current.delete(id);
      }
    }
  }, [reminders]);

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      notificationPermission !== "granted"
    ) {
      return;
    }

    const checkDueNotifications = () => {
      const now = Date.now();
      reminders.forEach((item) => {
        if (!item.remindAt || item.isDone) return;
        if (notifiedIdsRef.current.has(item.id)) return;

        const remindAtMs = new Date(item.remindAt).getTime();
        if (Number.isNaN(remindAtMs) || remindAtMs > now) return;

        const bodyParts = [
          item.taskDate ? `Data: ${formatDate(item.taskDate)}` : null,
          item.startTime
            ? `Horario: ${item.startTime}${item.endTime ? ` - ${item.endTime}` : ""}`
            : null,
          item.notes ? item.notes : null,
        ].filter(Boolean);

        new Notification("Lembrete - Selfit Assistent", {
          body: bodyParts.join(" | "),
        });
        notifiedIdsRef.current.add(item.id);
      });
    };

    checkDueNotifications();
    const interval = window.setInterval(checkDueNotifications, 30_000);
    return () => window.clearInterval(interval);
  }, [notificationPermission, reminders]);

  async function requestNotifications() {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setError("Este navegador nao suporta notificacoes.");
      return;
    }

    const result = await Notification.requestPermission();
    setNotificationPermission(result);
    if (result === "granted") {
      setMessage("Notificacoes ativadas com sucesso.");
      setError(null);
    } else {
      setError("Permissao de notificacao negada.");
    }
  }

  async function createReminder(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    setError(null);
    setMessage(null);

    try {
      const response = await fetch("/api/reminders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(payload.error ?? "Falha ao criar lembrete.");
        return;
      }

      setMessage("Lembrete/anotacao salvo com sucesso.");
      setForm((prev) => ({
        ...prev,
        title: "",
        notes: "",
        startTime: "",
        endTime: "",
        remindAt: "",
      }));
      await loadReminders();
    } catch {
      setError("Erro de conexao ao salvar lembrete.");
    } finally {
      setIsSaving(false);
    }
  }

  async function toggleDone(item: ReminderItem) {
    setError(null);
    setMessage(null);

    try {
      const response = await fetch(`/api/reminders/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isDone: !item.isDone }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(payload.error ?? "Falha ao atualizar checklist.");
        return;
      }

      if (item.isDone) {
        notifiedIdsRef.current.delete(item.id);
      }
      await loadReminders();
    } catch {
      setError("Erro de conexao ao atualizar checklist.");
    }
  }

  async function deleteReminder(item: ReminderItem) {
    const confirmed = window.confirm(`Excluir "${item.title}"?`);
    if (!confirmed) return;

    setError(null);
    setMessage(null);

    try {
      const response = await fetch(`/api/reminders/${item.id}`, {
        method: "DELETE",
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(payload.error ?? "Falha ao excluir lembrete.");
        return;
      }

      notifiedIdsRef.current.delete(item.id);
      setMessage("Item removido com sucesso.");
      await loadReminders();
    } catch {
      setError("Erro de conexao ao excluir lembrete.");
    }
  }

  return (
    <div className="space-y-6">
      <Card className="border-white/10 bg-card/80">
        <CardHeader>
          <CardTitle>Filtros e notificacoes</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-2">
              <Label>Visualizacao</Label>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant={viewMode === "day" ? "secondary" : "outline"}
                  onClick={() => setViewMode("day")}
                >
                  Somente data selecionada
                </Button>
                <Button
                  type="button"
                  variant={viewMode === "all" ? "secondary" : "outline"}
                  onClick={() => setViewMode("all")}
                >
                  Todos os itens
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Data de trabalho</Label>
              <Input
                type="date"
                value={selectedDate}
                onChange={(event) => {
                  setSelectedDate(event.target.value);
                  setForm((prev) => ({ ...prev, taskDate: event.target.value }));
                }}
              />
            </div>

            <div className="space-y-2">
              <Label>Notificacao</Label>
              {notificationPermission === "granted" ? (
                <p className="text-sm text-emerald-300">Ativada no navegador</p>
              ) : notificationPermission === "unsupported" ? (
                <p className="text-sm text-muted-foreground">
                  Navegador sem suporte a notificacoes
                </p>
              ) : (
                <Button type="button" variant="outline" onClick={requestNotifications}>
                  <BellRing className="mr-2 h-4 w-4" />
                  Ativar notificacoes
                </Button>
              )}
            </div>
          </div>

          {error ? (
            <p className="rounded-md border border-destructive/40 bg-destructive/10 p-2 text-sm text-destructive">
              {error}
            </p>
          ) : null}

          {message ? (
            <p className="rounded-md border border-emerald-500/30 bg-emerald-500/10 p-2 text-sm text-emerald-300">
              {message}
            </p>
          ) : null}
        </CardContent>
      </Card>

      <Card className="border-white/10 bg-card/80">
        <CardHeader>
          <CardTitle>Novo lembrete / anotacao</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={createReminder} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="title">Titulo</Label>
              <Input
                id="title"
                value={form.title}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, title: event.target.value }))
                }
                placeholder="Ex.: Conferir caixa e fechar vendas do turno"
                required
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-2">
                <Label htmlFor="taskDate">Data</Label>
                <Input
                  id="taskDate"
                  type="date"
                  value={form.taskDate}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, taskDate: event.target.value }))
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="startTime">Horario inicial</Label>
                <Input
                  id="startTime"
                  type="time"
                  value={form.startTime}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, startTime: event.target.value }))
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="endTime">Horario final</Label>
                <Input
                  id="endTime"
                  type="time"
                  value={form.endTime}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, endTime: event.target.value }))
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="remindAt">Lembrar em</Label>
                <Input
                  id="remindAt"
                  type="datetime-local"
                  value={form.remindAt}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, remindAt: event.target.value }))
                  }
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="notes">Anotacoes</Label>
              <Textarea
                id="notes"
                value={form.notes}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, notes: event.target.value }))
                }
                placeholder="Detalhes do que precisa ser feito"
              />
            </div>

            <Button type="submit" disabled={isSaving}>
              {isSaving ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Salvando...
                </>
              ) : (
                "Adicionar item"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="border-white/10 bg-card/80">
        <CardHeader>
          <CardTitle>Checklist e lembretes</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Carregando itens...</p>
          ) : sortedReminders.length ? (
            <div className="space-y-3">
              {sortedReminders.map((item) => (
                <div
                  key={item.id}
                  className="rounded-lg border border-border/70 bg-black/20 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={item.isDone}
                          onCheckedChange={() => toggleDone(item)}
                        />
                        <p
                          className={
                            item.isDone
                              ? "text-sm font-medium text-muted-foreground line-through"
                              : "text-sm font-medium text-foreground"
                          }
                        >
                          {item.title}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                        {item.taskDate ? (
                          <span className="inline-flex items-center gap-1">
                            <CalendarClock className="h-3.5 w-3.5" />
                            {formatDate(item.taskDate)}
                          </span>
                        ) : null}
                        {item.startTime || item.endTime ? (
                          <span className="inline-flex items-center gap-1">
                            <Clock3 className="h-3.5 w-3.5" />
                            {item.startTime || "--:--"}
                            {item.endTime ? ` - ${item.endTime}` : ""}
                          </span>
                        ) : null}
                        {item.remindAt ? (
                          <span className="inline-flex items-center gap-1">
                            <BellRing className="h-3.5 w-3.5" />
                            Lembrete: {formatReminderDateTime(item.remindAt)}
                          </span>
                        ) : null}
                      </div>

                      {item.notes ? (
                        <p className="rounded-md border border-border/60 bg-background/30 px-3 py-2 text-sm text-muted-foreground">
                          {item.notes}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant={item.isDone ? "outline" : "secondary"}
                        onClick={() => toggleDone(item)}
                      >
                        <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                        {item.isDone ? "Reabrir" : "Concluir"}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        onClick={() => deleteReminder(item)}
                      >
                        <Trash2 className="mr-1 h-3.5 w-3.5" />
                        Excluir
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Nenhum item para os filtros atuais.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
