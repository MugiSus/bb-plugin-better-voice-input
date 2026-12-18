import { Button } from "@/components/ui/button";
import { CHROME_SUBTLE_ICON_BUTTON_FOREGROUND_CLASS } from "@/components/ui/chrome-style-tokens";
import { COARSE_POINTER_PROMPT_ICON_ACTION_BUTTON_CLASS } from "@/components/ui/coarse-pointer-sizing";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { ExperimentalVoiceRecordingBarProps } from "@get-bb/plugin-sdk/app";
import type { ReactNode } from "react";
import { WaveformVisualizer } from "./WaveformVisualizer.js";

interface InlineVoiceBarProps extends ExperimentalVoiceRecordingBarProps {
  model: ReactNode;
  onAttach: (() => void) | undefined;
  uploading: boolean;
  submitButtonClass: string;
  submitLabel: string | undefined;
}

const CONTROL_BUTTON_CLASS =
  "inline-voice-cancel size-8 rounded-full p-0 max-md:pointer-coarse:size-10";
const ACTION_BUTTON_CLASS =
  "size-8 rounded-md p-0 max-md:pointer-coarse:size-10";

export function InlineVoiceBar({
  model,
  isCompact,
  onAttach,
  uploading,
  submitButtonClass,
  submitLabel,
  state,
  delivery,
  stream,
  microphoneWarning,
  submitIcon,
  onConfirm,
  onSend,
  onCancel,
}: InlineVoiceBarProps) {
  const isTranscribing = state === "transcribing";
  const isConfirming = isTranscribing && delivery === "insert";
  const isSending = isTranscribing && delivery === "send";

  return (
    <div className={cn("inline-voice-row", isCompact && "pl-3.5")}>
      {onAttach ? (
        <TooltipProvider delayDuration={300}>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label="Attach files"
                disabled={isTranscribing || uploading}
                onClick={onAttach}
                className={cn(
                  COARSE_POINTER_PROMPT_ICON_ACTION_BUTTON_CLASS,
                  CHROME_SUBTLE_ICON_BUTTON_FOREGROUND_CLASS,
                  "-ml-1.5 shrink-0",
                )}
              >
                <Icon name="Paperclip" className="size-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="top">Attach files</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      ) : null}
      {model ? (
        <div data-inline-voice-model="" inert={isTranscribing || undefined}>
          {model}
        </div>
      ) : null}
      <Button
        type="button"
        size="icon"
        variant="ghost"
        aria-label={
          isTranscribing ? "Cancel transcription" : "Cancel recording"
        }
        onClick={onCancel}
        className={CONTROL_BUTTON_CLASS}
      >
        <Icon name="X" className="size-4" />
      </Button>
      <div className="inline-voice-meter">
        <div
          className={cn("h-7 w-full", isTranscribing && "animate-shine-icon")}
        >
          <WaveformVisualizer stream={stream} active={!isTranscribing} />
        </div>
        <span className="sr-only" aria-live="polite">
          {isTranscribing ? "Transcribing" : "Recording"}
        </span>
      </div>
      {state === "recording" && microphoneWarning ? (
        <span role="status" className="sr-only">
          {microphoneWarning}
        </span>
      ) : null}
      <div className="inline-voice-actions">
        <TooltipProvider delayDuration={300}>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                size="icon"
                variant="secondary"
                aria-label={
                  isConfirming
                    ? "Transcribing voice input"
                    : "Stop and add to draft"
                }
                disabled={isTranscribing}
                onClick={onConfirm}
                className={cn(
                  ACTION_BUTTON_CLASS,
                  isConfirming && "disabled:opacity-100",
                )}
              >
                {isConfirming ? (
                  <Icon name="Spinner" className="size-4 animate-spin" />
                ) : (
                  <Icon
                    name="Square"
                    className="size-3.5 fill-current [&_*]:stroke-0"
                  />
                )}
              </Button>
            </TooltipTrigger>
            <TooltipContent side="top">Add to draft</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                data-promptbox-submit-action=""
                size={isCompact ? "icon" : "sm"}
                variant="default"
                aria-label={
                  uploading
                    ? "Uploading attachments..."
                    : isSending
                      ? "Transcribing and sending"
                      : "Send voice input"
                }
                disabled={isTranscribing || uploading}
                onClick={onSend}
                className={cn(
                  submitButtonClass,
                  isSending && "disabled:opacity-100",
                )}
              >
                {isSending || uploading ? (
                  <Icon name="Spinner" className="size-4 animate-spin" />
                ) : (
                  <Icon name={submitIcon} className="size-4" />
                )}
                {submitLabel !== undefined ? (
                  <span data-promptbox-submit-label="">{submitLabel}</span>
                ) : null}
              </Button>
            </TooltipTrigger>
            <TooltipContent side="top">Send</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>
    </div>
  );
}
