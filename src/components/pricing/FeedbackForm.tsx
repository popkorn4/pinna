"use client";

import { useState } from "react";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { submitFeedback } from "@/server/feedback-actions";

export function FeedbackForm() {
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [errorText, setErrorText] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("loading");
    setErrorText("");
    const res = await submitFeedback({ message });
    if (res.ok) {
      setStatus("done");
      setMessage("");
    } else {
      setStatus("error");
      setErrorText(res.error);
    }
  }

  if (status === "done") {
    return (
      <p className="text-center text-sm text-muted-foreground py-4">
        Спасибо! Мы обязательно прочитаем.
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3 max-w-xl mx-auto">
      <Textarea
        placeholder="Расскажите, чего вам не хватает..."
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        rows={3}
        disabled={status === "loading"}
        className="resize-none"
      />
      {status === "error" && (
        <p className="text-sm text-destructive">{errorText}</p>
      )}
      <Button
        type="submit"
        disabled={status === "loading" || message.trim().length < 3}
        className="self-end"
      >
        {status === "loading" ? "Отправка..." : "Отправить"}
      </Button>
    </form>
  );
}
