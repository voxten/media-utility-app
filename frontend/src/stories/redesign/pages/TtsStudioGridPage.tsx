// Voxwell-inspired modular Bento Grid Text-to-Speech Studio.

import { useEffect, useState } from "react";
import { useRedesignCopy } from "../copy";
import { CheckIcon, FolderIcon, MicIcon, PauseIcon, PlayIcon } from "../icons";
import {
  BentoCard,
  BentoGrid,
  RdButton,
  RdPathBar,
  RdPillGroup,
  RdSlider,
  RdStatusDot,
  VoxwellWaveform,
} from "../primitives";

type VoiceId = "zofia" | "marek" | "sienna" | "marcus";
type EngineId = "edge" | "local";
type AudioFmt = "mp3" | "wav" | "ogg";

export function TtsStudioGridPage() {
  const copy = useRedesignCopy();
  const [text, setText] = useState(copy.tts.sampleText);
  const [voiceId, setVoiceId] = useState<VoiceId>("zofia");
  const [engine, setEngine] = useState<EngineId>("edge");
  const [rate, setRate] = useState(0);
  const [fmt, setFmt] = useState<AudioFmt>("mp3");
  const [fileName, setFileName] = useState("studio_intro");
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0.42);
  const [previewingId, setPreviewingId] = useState<VoiceId | null>(null);
  const [generated, setGenerated] = useState(false);

  const voices: Array<{ id: VoiceId; name: string; tag: string; initials: string; color: string }> = [
    { id: "zofia", name: "Zofia", tag: copy.tts.voiceTags.plNat, initials: "ZO", color: "#5f6ad9" },
    { id: "marek", name: "Marek", tag: copy.tts.voiceTags.plNar, initials: "MA", color: "#3d7a64" },
    { id: "sienna", name: "Sienna", tag: copy.tts.voiceTags.enEd, initials: "SI", color: "#9c6343" },
    { id: "marcus", name: "Marcus", tag: copy.tts.voiceTags.ukStu, initials: "MR", color: "#4d5c78" },
  ];

  const activeVoice = voices.find((v) => v.id === voiceId) ?? voices[0];
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const estSecs = Math.max(2, Math.round((words / 2.4) / (1 + rate / 140)));

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setProgress((prev) => {
        if (prev >= 1) {
          setPlaying(false);
          return 0;
        }
        return Math.min(1, prev + 0.025);
      });
    }, 180);
    return () => window.clearInterval(id);
  }, [playing]);

  return (
    <div className="rd-page-inner">
      <header className="rd-page-header">
        <div>
          <h1 className="rd-page-title rd-page-title-serif">{copy.tts.title}</h1>
          <p className="rd-page-sub">{copy.tts.subtitle}</p>
        </div>
      </header>

      <BentoGrid>
        {/* Script Composer (Col 7) */}
        <BentoCard
          colSpan={7}
          title={copy.tts.scriptTitle}
          headerRight={
            <RdButton size="sm" variant="subtle" onClick={() => setText("")}>
              {copy.tts.clear}
            </RdButton>
          }
          footer={
            <>
              <span className="rd-mono rd-dim" style={{ fontSize: 11.5 }}>
                {copy.tts.counter(words, text.length, estSecs)}
              </span>
              <span className="rd-dim" style={{ fontSize: 11.5 }}>
                UTF-8
              </span>
            </>
          }
        >
          <textarea
            className="rd-textarea"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setGenerated(false);
            }}
          />
        </BentoCard>

        {/* Voice Library (Col 5 — Voxwell DNA) */}
        <BentoCard
          colSpan={5}
          title={copy.tts.libraryTitle}
          headerRight={<span className="rd-nav-count">{voices.length}</span>}
        >
          <div className="rd-col" style={{ gap: 4 }}>
            {voices.map((v) => {
              const selected = v.id === voiceId;
              const isSamplePlaying = previewingId === v.id;
              return (
                <div
                  key={v.id}
                  role="button"
                  tabIndex={0}
                  className={`rd-voice-row${selected ? " is-active" : ""}`}
                  onClick={() => {
                    setVoiceId(v.id);
                    setGenerated(false);
                  }}
                  onKeyDown={(e) => e.key === "Enter" && setVoiceId(v.id)}
                >
                  <div className="rd-voice-avatar" style={{ background: v.color }}>
                    {v.initials}
                  </div>
                  <div className="rd-run-meta">
                    <span className="rd-run-title">{v.name}</span>
                    <span className="rd-run-sub">{v.tag}</span>
                  </div>
                  <button
                    type="button"
                    className="rd-voice-play"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPreviewingId(isSamplePlaying ? null : v.id);
                    }}
                    aria-label={v.name}
                  >
                    {isSamplePlaying ? <PauseIcon size={11} /> : <PlayIcon size={11} />}
                  </button>
                </div>
              );
            })}
          </div>
        </BentoCard>

        {/* Waveform Studio Player (Col 7 — Voxwell DNA) */}
        <BentoCard
          colSpan={7}
          title={copy.tts.previewTitle}
          headerRight={
            <RdButton size="sm" variant="ghost">
              <FolderIcon size={13} />
              {copy.tts.showInFolder}
            </RdButton>
          }
        >
          <VoxwellWaveform
            title={`${fileName || "output"}.${fmt}`}
            meta={`${activeVoice.name} · ${rate >= 0 ? `+${rate}%` : `${rate}%`} · ${engine === "edge" ? "Edge Neural" : "pyttsx3"}`}
            durationSec={estSecs}
            progress={progress}
            playing={playing}
            onTogglePlay={() => setPlaying((p) => !p)}
            onSeek={(next) => setProgress(next)}
          />
        </BentoCard>

        {/* Engine & Export Card (Col 5) */}
        <BentoCard colSpan={5} title={copy.tts.engineTitle}>
          <div className="rd-col" style={{ gap: 6 }}>
            <button
              type="button"
              className={`rd-voice-row${engine === "edge" ? " is-active" : ""}`}
              style={{ borderColor: engine === "edge" ? "var(--rd-border-strong)" : "var(--rd-border)" }}
              onClick={() => setEngine("edge")}
            >
              <div className="rd-run-meta">
                <span className="rd-run-title">{copy.tts.edgeLabel}</span>
                <span className="rd-run-sub">{copy.tts.edgeSub}</span>
              </div>
              <span className="rd-row" style={{ gap: 5, fontSize: 11.5 }}>
                <RdStatusDot tone="sage" />
                <span className="rd-sage">{copy.nav.defaultBadge}</span>
              </span>
            </button>
            <button
              type="button"
              className={`rd-voice-row${engine === "local" ? " is-active" : ""}`}
              style={{ borderColor: engine === "local" ? "var(--rd-border-strong)" : "var(--rd-border)" }}
              onClick={() => setEngine("local")}
            >
              <div className="rd-run-meta">
                <span className="rd-run-title">{copy.tts.localLabel}</span>
                <span className="rd-run-sub">{copy.tts.localSub}</span>
              </div>
              <span className="rd-dim" style={{ fontSize: 11.5 }}>
                {copy.nav.standby}
              </span>
            </button>
          </div>

          <RdSlider
            label={copy.tts.rate}
            value={rate}
            min={-50}
            max={100}
            step={5}
            format={(v) => `${v > 0 ? "+" : ""}${v}%`}
            onChange={setRate}
          />

          <div className="rd-row" style={{ gap: 8 }}>
            <input
              className="rd-input rd-input-mono"
              style={{ flex: "1 1 0" }}
              value={fileName}
              onChange={(e) => setFileName(e.target.value)}
            />
            <RdPillGroup<AudioFmt>
              value={fmt}
              onChange={setFmt}
              options={[
                { value: "mp3", label: "MP3" },
                { value: "wav", label: "WAV" },
                { value: "ogg", label: "OGG" },
              ]}
            />
          </div>

          <RdPathBar path="D:\Media\Voice" actionLabel={copy.compressor.change} />

          <RdButton
            variant="primary"
            size="lg"
            block
            disabled={!text.trim()}
            onClick={() => {
              setGenerated(true);
              setProgress(0);
              setPlaying(true);
            }}
          >
            {generated ? (
              <>
                <CheckIcon size={15} />
                {copy.tts.generated}
              </>
            ) : (
              <>
                <MicIcon size={14} />
                {copy.tts.generate}
              </>
            )}
          </RdButton>
        </BentoCard>
      </BentoGrid>
    </div>
  );
}
