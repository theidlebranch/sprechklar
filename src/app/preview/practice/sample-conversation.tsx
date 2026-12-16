"use client";

import { TextCursorInput } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Composer } from "../../../components/practice/composer";
import { Message } from "../../../components/practice/message";
import { Button, ButtonGroup, IconButton } from "../../../components/ui/controls";
import { PlayGerman, VoiceInput } from "../../session/[id]/browser-speech";

const script = [
  ["Sehr gern. Möchten Sie Milch dazu?", "Mit Milch?"],
  ["Was essen Sie gern zum Kaffee?", "Möchten Sie Kuchen?"],
  ["Wir haben heute Apfelkuchen. Möchten Sie ein Stück?", "Ein Stück Apfelkuchen?"],
  ["Alles klar, vielen Dank!", "Danke!"],
] as const;

export function SampleConversation() {
  const [lines, setLines] = useState(["Guten Tag! Ich möchte einen Kaffee, bitte.", "Ja, bitte. Mit ein bisschen Milch."]);
  const [draft, setDraft] = useState("");
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const transcript = useRef<HTMLOListElement>(null);

  useEffect(() => {
    if (transcript.current) transcript.current.scrollTop = transcript.current.scrollHeight;
  }, [lines]);

  return (
    <section aria-label="Conversation" className="practice-conversation">
      <Link href="/" className="end-session">Exit preview</Link>
      {!lines.length && <p className="empty">Try ordering a coffee in German. You can speak or type.</p>}
      <ol className="transcript" aria-label="Messages" ref={transcript}>
        {lines.map((text, index) => (
          <SampleExchange key={index} text={text} index={index} />
        ))}
      </ol>
      <form className="practice-form" onSubmit={event => {
        event.preventDefault();
        if (listening || !draft.trim() || lines.length >= script.length) return;
        setLines([...lines, draft]);
        setDraft("");
      }}>
        {lines.length === script.length ?
          <Button type="button" onClick={() => setLines([])}>Start preview again</Button> :
          <Composer value={listening ? interim : draft} onChange={setDraft} listening={listening} disabled={false}>
            <VoiceInput disabled={!listening && Boolean(draft.trim())} onBusy={setListening} onPreview={setInterim} onTranscript={setDraft} />
          </Composer>}
      </form>
    </section>
  );
}

function SampleExchange({ text, index }: { text: string; index: number }) {
  const [simple, setSimple] = useState(false);
  const exchange = script[index];
  if (!exchange) return null;
  const [reply, simpler] = exchange;
  return (
    <>
      <Message speaker="learner" text={text} />
      <Message speaker="partner" partnerName="Alex" text={reply}>
        <ButtonGroup label="Reply actions">
          <PlayGerman id={`preview:${index}`} text={reply} />
          {simple ? <div><small>Simpler version</small><p lang="de">{simpler}</p></div> :
            <IconButton label="Say it more simply" onClick={() => setSimple(true)}>
              <TextCursorInput size={16} aria-hidden />
            </IconButton>}
        </ButtonGroup>
      </Message>
    </>
  );
}
