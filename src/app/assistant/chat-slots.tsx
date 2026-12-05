"use client";

import type { ComponentProps } from "react";
import { CopilotChatReasoningMessage } from "@copilotkit/react-core/v2";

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

/** The `input` slot for every chat: the customer's and the staff's (page and side panel). */
export const CHAT_INPUT = { addMenuButton: NoAddMenu };
