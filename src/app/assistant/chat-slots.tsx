"use client";

import type { ComponentProps } from "react";
import { CopilotChatReasoningMessage } from "@copilotkit/react-core/v2";

type HeaderProps = ComponentProps<typeof CopilotChatReasoningMessage.Header>;

/**
 * CopilotKit's "Thought for N seconds" times the whole run while the thinking is the latest
 * message, so it also counts the time someone spends picking a slot or deciding on an approval
 * card. It can't time only the model, so the label says "Thoughts" once thinking ends; while the
 * model thinks it still shows CopilotKit's live "Thinking…".
 */
function ReasoningHeader(props: HeaderProps) {
  return <CopilotChatReasoningMessage.Header {...props} label={props.isStreaming ? props.label : "Thoughts"} />;
}

/** The `messageView` slot for every chat: the customer's and the staff's (page and side panel). */
export const CHAT_MESSAGE_VIEW = { reasoningMessage: { header: ReasoningHeader } };

/** The chats take no attachments, so the input has no "+" button. */
function NoAddMenu() {
  return null;
}

/** The `input` slot for every chat: the customer's and the staff's (page and side panel). */
export const CHAT_INPUT = { addMenuButton: NoAddMenu };
