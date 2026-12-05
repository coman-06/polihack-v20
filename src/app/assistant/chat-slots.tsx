"use client";

import { useEffect, useRef, useState, type ComponentProps } from "react";
import { CopilotChatInput, CopilotChatReasoningMessage } from "@copilotkit/react-core/v2";
import { cardIsWaiting } from "@/components/waiting-card";

type HeaderProps = ComponentProps<typeof CopilotChatReasoningMessage.Header>;

/**
 * CopilotKit's "Thought for N seconds" times the whole run while the thinking is the latest
 * message, so it also counts the time someone spends picking a slot or deciding on an approval
 * card. It can't time only the model, so the label says "Thoughts" once thinking ends; while the
 * model thinks it still shows CopilotKit's live "Thinking…". A thinking block with no text
 * (the model's thinking isn't shown) leaves no "Thoughts" label behind once it ends.
 */
function ReasoningHeader(props: HeaderProps) {
  if (!props.isStreaming && !props.hasContent) return null;
  return <CopilotChatReasoningMessage.Header {...props} label={props.isStreaming ? props.label : "Thoughts"} />;
}

/**
 * CopilotKit draws the composer's send and attach buttons at 36 px and the suggestion pills at 28 px:
 * 44 px on a phone. Every chat uses it: both Assistant pages, My car's panel and the board's panel.
 */
export const CHAT_TOUCH =
  "max-sm:[&_button[aria-label='Send_message']]:size-11 max-sm:[&_button[aria-label='Stop']]:size-11 max-sm:[&_[data-slot=suggestion-pill]]:min-h-11 max-sm:[&_[data-slot=suggestion-pill]]:px-3.5";

/** The `messageView` slot for every chat: the customer's and the staff's (page and side panel). */
export const CHAT_MESSAGE_VIEW = { reasoningMessage: { header: ReasoningHeader } };

/** The chats take no attachments, so the input has no "+" button. */
function NoAddMenu() {
  return null;
}

/** Shown under the input instead of the disclaimer while a card waits for an answer. */
function WaitHint() {
  return (
    <p role="status" className="px-1 pt-1.5 text-center text-sm font-medium text-amber-800 dark:text-amber-300">
      Answer the card above first, then send this message: it&apos;s still in the box.
    </p>
  );
}

/**
 * While a card waits for the person (pick a time, approve, confirm), CopilotKit queues a typed
 * message behind it: the box emptied and nothing appeared, so the message looked lost. The text
 * now stays in the box and the line under it says to answer the card first.
 */
function GuardedInput(props: ComponentProps<typeof CopilotChatInput>) {
  const { onSubmitMessage, onChange } = props;
  const [hint, setHint] = useState(false);
  // The input clears itself right after a submit: keep the text when we held the message back.
  const heldBack = useRef(false);
  useEffect(() => {
    if (!hint) return;
    const t = setInterval(() => {
      if (!cardIsWaiting()) setHint(false);
    }, 400);
    return () => clearInterval(t);
  }, [hint]);
  return (
    <CopilotChatInput
      {...props}
      addMenuButton={NoAddMenu}
      // No handler while the chat is still connecting: CopilotKit then keeps Send disabled.
      onSubmitMessage={
        onSubmitMessage &&
        ((value: string) => {
          if (cardIsWaiting()) {
            heldBack.current = true;
            setHint(true);
            return;
          }
          setHint(false);
          onSubmitMessage(value);
        })
      }
      onChange={(value: string) => {
        if (heldBack.current && value === "") {
          heldBack.current = false;
          return;
        }
        heldBack.current = false;
        onChange?.(value);
      }}
      showDisclaimer={hint ? true : props.showDisclaimer}
      disclaimer={hint ? WaitHint : props.disclaimer}
    />
  );
}

/** The `input` slot for every chat: the customer's and the staff's (page and side panel). */
export const CHAT_INPUT = GuardedInput;
