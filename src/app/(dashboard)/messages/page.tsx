
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Building2,
  Check,
  Loader2,
  MessageCircle,
  Plus,
  Search,
  Send,
  Users,
  X,
} from "lucide-react";

type Employee = {
  id: string;
  fullName: string;
  email: string;
  position: string;
  profileImage?: string | null;
  department?: {
    id: string;
    name: string;
  } | null;
};

type Department = {
  id: string;
  name: string;
};

type Participant = {
  employeeId?: string | null;
  departmentId?: string | null;
  employee?: Employee | null;
  department?: Department | null;
};

type Message = {
  id: string;
  content: string | null;
  createdAt: string;
  senderEmployeeId: string;
  senderEmployee: Employee;
};

type Conversation = {
  id: string;
  type: string;
  createdAt: string;
  lastMessageAt?: string | null;
  participants: Participant[];
  messages: Message[];
};

type CurrentUser = {
  id: string;
  employee?: Employee | null;
};

export default function MessagesPage() {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [selectedConversation, setSelectedConversation] =
    useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [messageText, setMessageText] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [showNewConversation, setShowNewConversation] = useState(false);
  const [conversationType, setConversationType] = useState<
    "DIRECT" | "EMPLOYEE_DEPARTMENT" | "DEPARTMENT_DEPARTMENT"
  >("DIRECT");
  const [targetEmployeeId, setTargetEmployeeId] = useState("");
  const [targetDepartmentId, setTargetDepartmentId] = useState("");
  const [creating, setCreating] = useState(false);
  const [directorySearch, setDirectorySearch] = useState("");

  const currentEmployeeId = user?.employee?.id;

  const getErrorMessage = async (response: Response) => {
    const data = await response.json().catch(() => ({}));
    return data.message || "Something went wrong";
  };

  const loadInitialData = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const [userResponse, conversationResponse, directoryResponse] =
        await Promise.all([
          fetch("/api/auth/me"),
          fetch("/api/conversations"),
          fetch("/api/employees/directory"),
        ]);

      if (!userResponse.ok) {
        throw new Error(await getErrorMessage(userResponse));
      }

      if (!conversationResponse.ok) {
        throw new Error(await getErrorMessage(conversationResponse));
      }

      if (!directoryResponse.ok) {
        throw new Error(await getErrorMessage(directoryResponse));
      }

      const userData = await userResponse.json();
      const conversationData = await conversationResponse.json();
      const directoryData = await directoryResponse.json();

      setUser(userData.user || userData);
      setConversations(conversationData.conversations || []);
      setEmployees(directoryData.employees || []);
      setDepartments(directoryData.departments || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load messages"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  const loadMessages = useCallback(async (conversationId: string) => {
    try {
      setLoadingMessages(true);
      setError("");

      const response = await fetch(
        `/api/conversations/${conversationId}/messages?page=1&limit=100`
      );

      if (!response.ok) {
        throw new Error(await getErrorMessage(response));
      }

      const data = await response.json();
      setMessages(data.messages || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load conversation"
      );
      setMessages([]);
    } finally {
      setLoadingMessages(false);
    }
  }, []);

  const openConversation = (conversation: Conversation) => {
    setSelectedConversation(conversation);
    loadMessages(conversation.id);
  };

  const getConversationName = (conversation: Conversation) => {
    const otherEmployees = conversation.participants
      .filter(
        (participant) =>
          participant.employeeId !== currentEmployeeId &&
          participant.employee
      )
      .map((participant) => participant.employee!.fullName);

    const departmentNames = conversation.participants
      .filter((participant) => participant.department)
      .map((participant) => participant.department!.name);

    if (conversation.type === "DIRECT") {
      return otherEmployees.join(", ") || "Direct conversation";
    }

    if (conversation.type === "EMPLOYEE_DEPARTMENT") {
      return departmentNames[0] || "Department conversation";
    }

    if (conversation.type === "DEPARTMENT_DEPARTMENT") {
      return departmentNames.join(" ↔ ") || "Department conversation";
    }

    return [...otherEmployees, ...departmentNames].join(", ") || "Group conversation";
  };

  const getConversationIcon = (conversation: Conversation) => {
    if (conversation.type === "DIRECT") return <MessageCircle size={18} />;
    if (conversation.type === "GROUP") return <Users size={18} />;
    return <Building2 size={18} />;
  };

  const filteredConversations = useMemo(() => {
    return conversations.filter((conversation) =>
      getConversationName(conversation)
        .toLowerCase()
        .includes(search.toLowerCase())
    );
  }, [conversations, search, currentEmployeeId]);

  const filteredEmployees = employees.filter((employee) =>
    `${employee.fullName} ${employee.email} ${employee.department?.name || ""}`
      .toLowerCase()
      .includes(directorySearch.toLowerCase())
  );

  const createConversation = async () => {
    try {
      setCreating(true);
      setError("");

      let body: Record<string, string> = {
        type: conversationType,
      };

      if (conversationType === "DIRECT") {
        if (!targetEmployeeId) {
          setError("Please select an employee");
          return;
        }

        body.targetEmployeeId = targetEmployeeId;
      }

      if (conversationType === "EMPLOYEE_DEPARTMENT") {
        if (!targetDepartmentId) {
          setError("Please select a department");
          return;
        }

        body.departmentId = targetDepartmentId;
      }

      if (conversationType === "DEPARTMENT_DEPARTMENT") {
        if (!targetDepartmentId) {
          setError("Please select a department");
          return;
        }

        body.targetDepartmentId = targetDepartmentId;
      }

      const response = await fetch("/api/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        throw new Error(await getErrorMessage(response));
      }

      const data = await response.json();
      const newConversation = data.conversation as Conversation;

      setConversations((previous) => [
        newConversation,
        ...previous.filter((item) => item.id !== newConversation.id),
      ]);

      setShowNewConversation(false);
      setTargetEmployeeId("");
      setTargetDepartmentId("");
      setDirectorySearch("");
      setSelectedConversation(newConversation);
      await loadMessages(newConversation.id);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to create conversation"
      );
    } finally {
      setCreating(false);
    }
  };

  const sendMessage = async (event: React.FormEvent) => {
    event.preventDefault();

    if (!selectedConversation || !messageText.trim() || sending) return;

    try {
      setSending(true);
      setError("");

      const response = await fetch(
        `/api/conversations/${selectedConversation.id}/messages`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content: messageText.trim() }),
        }
      );

      if (!response.ok) {
        throw new Error(await getErrorMessage(response));
      }

      const data = await response.json();

      setMessages((previous) => [...previous, data.data]);
      setMessageText("");

      setConversations((previous) =>
        previous
          .map((conversation) =>
            conversation.id === selectedConversation.id
              ? {
                  ...conversation,
                  lastMessageAt: data.data.createdAt,
                  messages: [data.data],
                }
              : conversation
          )
          .sort(
            (a, b) =>
              new Date(b.lastMessageAt || b.createdAt).getTime() -
              new Date(a.lastMessageAt || a.createdAt).getTime()
          )
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to send message"
      );
    } finally {
      setSending(false);
    }
  };

  const formatTime = (date: string) => {
    return new Date(date).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const formatDate = (date: string) => {
    const value = new Date(date);
    const today = new Date();

    if (value.toDateString() === today.toDateString()) {
      return formatTime(date);
    }

    return value.toLocaleDateString([], {
      day: "numeric",
      month: "short",
    });
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="animate-spin text-teal-700" size={32} />
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100vh-120px)] min-h-[600px] flex-col gap-5">
      <div>
        <h1 className="text-2xl font-bold text-stone-900 dark:text-white">
          Messages
        </h1>
        <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
          Communicate with colleagues and departments.
        </p>
      </div>

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
          <span>{error}</span>
          <button onClick={() => setError("")} aria-label="Dismiss error">
            <X size={18} />
          </button>
        </div>
      )}

      <div className="flex min-h-0 flex-1 overflow-hidden rounded-xl border border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900">
        <aside
          className={`w-full flex-shrink-0 flex-col border-r border-stone-200 dark:border-stone-800 md:flex md:w-[340px] ${
            selectedConversation ? "hidden" : "flex"
          }`}
        >
          <div className="border-b border-stone-200 p-4 dark:border-stone-800">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-stone-900 dark:text-white">
                Conversations
              </h2>

              <button
                onClick={() => {
                  setError("");
                  setShowNewConversation(true);
                }}
                className="flex items-center gap-1.5 rounded-lg bg-teal-600 px-3 py-2 text-sm font-medium text-white transition hover:bg-teal-700"
              >
                <Plus size={16} />
                New
              </button>
            </div>

            <div className="relative mt-4">
              <Search
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-500"
              />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search conversations..."
                className="w-full rounded-xl border border-stone-200 bg-white py-2.5 pl-10 pr-3 text-sm outline-none transition focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 dark:border-stone-700 dark:bg-stone-800 dark:text-white"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto">
            {filteredConversations.length === 0 ? (
              <div className="px-5 py-12 text-center">
                <MessageCircle
                  size={32}
                  className="mx-auto text-stone-300"
                />
                <p className="mt-3 text-sm font-medium text-stone-600 dark:text-stone-300">
                  No conversations yet
                </p>
                <p className="mt-1 text-xs text-stone-500">
                  Start a conversation with a colleague.
                </p>
              </div>
            ) : (
              filteredConversations.map((conversation) => {
                const lastMessage = conversation.messages?.[0];

                return (
                  <button
                    key={conversation.id}
                    onClick={() => openConversation(conversation)}
                    className={`flex w-full items-start gap-3 border-b border-stone-100 px-4 py-4 text-left transition hover:bg-stone-50 dark:border-stone-800 dark:hover:bg-stone-800/60 ${
                      selectedConversation?.id === conversation.id
                        ? "bg-teal-50 dark:bg-teal-950/30"
                        : ""
                    }`}
                  >
                    <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-teal-100 text-teal-700 dark:bg-teal-900/40 dark:text-teal-300">
                      {getConversationIcon(conversation)}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-semibold text-stone-900 dark:text-white">
                          {getConversationName(conversation)}
                        </p>
                        <span className="flex-shrink-0 text-[11px] text-stone-500">
                          {formatDate(
                            conversation.lastMessageAt ||
                              lastMessage?.createdAt ||
                              conversation.createdAt
                          )}
                        </span>
                      </div>

                      <p className="mt-1 truncate text-xs text-stone-500 dark:text-stone-400">
                        {lastMessage?.content || "No messages yet"}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        <section
          className={`min-w-0 flex-1 flex-col ${
            selectedConversation ? "flex" : "hidden md:flex"
          }`}
        >
          {!selectedConversation ? (
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
              <div className="flex h-20 w-20 items-center justify-center rounded-full bg-teal-50 text-teal-700 dark:bg-teal-950/40 dark:text-teal-300">
                <MessageCircle size={36} />
              </div>
              <h3 className="mt-5 text-lg font-semibold text-stone-900 dark:text-white">
                Your messages
              </h3>
              <p className="mt-2 max-w-sm text-sm text-stone-500 dark:text-stone-400">
                Select a conversation to view messages or start a new
                conversation with a colleague.
              </p>
              <button
                onClick={() => setShowNewConversation(true)}
                className="mt-5 flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-700"
              >
                <Plus size={17} />
                Start a conversation
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-3 border-b border-stone-200 px-4 py-3.5 dark:border-stone-800">
                <button
                  onClick={() => setSelectedConversation(null)}
                  className="rounded-lg p-2 text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800 md:hidden"
                  aria-label="Back to conversations"
                >
                  <ArrowLeft size={20} />
                </button>

                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-teal-100 text-teal-700 dark:bg-teal-900/40 dark:text-teal-300">
                  {getConversationIcon(selectedConversation)}
                </div>

                <div className="min-w-0">
                  <h3 className="truncate text-sm font-semibold text-stone-900 dark:text-white">
                    {getConversationName(selectedConversation)}
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    {selectedConversation.type.replaceAll("_", " ")}
                  </p>
                </div>
              </div>

              <div className="flex-1 space-y-4 overflow-y-auto bg-stone-50/70 p-4 dark:bg-stone-950/30 sm:p-6">
                {loadingMessages ? (
                  <div className="flex h-full items-center justify-center">
                    <Loader2
                      className="animate-spin text-teal-700"
                      size={28}
                    />
                  </div>
                ) : messages.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center text-center">
                    <MessageCircle
                      size={30}
                      className="text-stone-300"
                    />
                    <p className="mt-3 text-sm text-stone-500 dark:text-stone-400">
                      No messages yet. Say hello!
                    </p>
                  </div>
                ) : (
                  messages.map((message) => {
                    const isMine =
                      message.senderEmployeeId === currentEmployeeId;

                    return (
                      <div
                        key={message.id}
                        className={`flex ${
                          isMine ? "justify-end" : "justify-start"
                        }`}
                      >
                        <div
                          className={`max-w-[85%] rounded-xl px-4 py-3 sm:max-w-[70%] ${
                            isMine
                              ? "rounded-br-md bg-teal-600 text-white"
                              : "rounded-bl-md border border-stone-200 bg-white text-stone-800 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100"
                          }`}
                        >
                          {!isMine && (
                            <p className="mb-1 text-xs font-semibold text-teal-700 dark:text-teal-400">
                              {message.senderEmployee.fullName}
                            </p>
                          )}

                          <p className="whitespace-pre-wrap break-words text-sm">
                            {message.content}
                          </p>

                          <p
                            className={`mt-1 text-right text-[10px] ${
                              isMine
                                ? "text-white/80"
                                : "text-stone-500"
                            }`}
                          >
                            {formatTime(message.createdAt)}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <form
                onSubmit={sendMessage}
                className="border-t border-stone-200 bg-white p-3 dark:border-stone-800 dark:bg-stone-900 sm:p-4"
              >
                <div className="flex items-end gap-2">
                  <textarea
                    value={messageText}
                    onChange={(event) => setMessageText(event.target.value)}
                    onKeyDown={(event) => {
                      if (
                        event.key === "Enter" &&
                        !event.shiftKey &&
                        !event.nativeEvent.isComposing
                      ) {
                        event.preventDefault();
                        event.currentTarget.form?.requestSubmit();
                      }
                    }}
                    placeholder="Write a message..."
                    rows={1}
                    maxLength={5000}
                    className="max-h-32 min-h-11 flex-1 resize-y rounded-xl border border-stone-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 dark:border-stone-700 dark:bg-stone-800 dark:text-white"
                  />

                  <button
                    type="submit"
                    disabled={!messageText.trim() || sending || loadingMessages}
                    className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-teal-600 text-white transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-50"
                    aria-label="Send message"
                  >
                    {sending ? (
                      <Loader2 className="animate-spin" size={19} />
                    ) : (
                      <Send size={18} />
                    )}
                  </button>
                </div>
                <p className="mt-2 text-[11px] text-stone-500">
                  Press Enter to send. Shift + Enter for a new line.
                </p>
              </form>
            </>
          )}
        </section>
      </div>

      {showNewConversation && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/50 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white shadow-xl dark:bg-stone-900">
            <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4 dark:border-stone-800">
              <div>
                <h2 className="font-semibold text-stone-900 dark:text-white">
                  New conversation
                </h2>
                <p className="mt-1 text-xs text-stone-500">
                  Choose who you want to communicate with.
                </p>
              </div>
              <button
                onClick={() => setShowNewConversation(false)}
                className="rounded-lg p-2 text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800"
                aria-label="Close modal"
              >
                <X size={19} />
              </button>
            </div>

            <div className="space-y-5 p-5">
              <div>
                <label className="mb-2 block text-sm font-medium text-stone-700 dark:text-stone-200">
                  Conversation type
                </label>
                <select
                  value={conversationType}
                  onChange={(event) =>
                    setConversationType(
                      event.target.value as
                        | "DIRECT"
                        | "EMPLOYEE_DEPARTMENT"
                        | "DEPARTMENT_DEPARTMENT"
                    )
                  }
                  className="w-full rounded-xl border border-stone-200 bg-white px-3 py-3 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 dark:border-stone-700 dark:bg-stone-800 dark:text-white"
                >
                  <option value="DIRECT">Direct message</option>
                  <option value="EMPLOYEE_DEPARTMENT">
                    Message a department
                  </option>
                  <option value="DEPARTMENT_DEPARTMENT">
                    Department to department
                  </option>
                </select>
              </div>

              {conversationType === "DIRECT" ? (
                <div>
                  <label className="mb-2 block text-sm font-medium text-stone-700 dark:text-stone-200">
                    Select colleague
                  </label>

                  <div className="relative mb-3">
                    <Search
                      size={16}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-500"
                    />
                    <input
                      value={directorySearch}
                      onChange={(event) =>
                        setDirectorySearch(event.target.value)
                      }
                      placeholder="Search colleagues..."
                      className="w-full rounded-xl border border-stone-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 dark:border-stone-700 dark:bg-stone-800 dark:text-white"
                    />
                  </div>

                  <div className="max-h-52 space-y-2 overflow-y-auto">
                    {filteredEmployees.map((employee) => (
                      <button
                        key={employee.id}
                        type="button"
                        onClick={() => setTargetEmployeeId(employee.id)}
                        className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left ${
                          targetEmployeeId === employee.id
                            ? "border-teal-500 bg-teal-50 dark:bg-teal-950/30"
                            : "border-stone-200 hover:bg-stone-50 dark:border-stone-700 dark:hover:bg-stone-800"
                        }`}
                      >
                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-stone-100 text-sm font-semibold text-stone-600 dark:bg-stone-700 dark:text-stone-200">
                          {employee.fullName.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-stone-900 dark:text-white">
                            {employee.fullName}
                          </p>
                          <p className="truncate text-xs text-stone-500">
                            {employee.position}
                            {employee.department
                              ? ` · ${employee.department.name}`
                              : ""}
                          </p>
                        </div>
                        {targetEmployeeId === employee.id && (
                          <Check size={18} className="text-teal-700" />
                        )}
                      </button>
                    ))}

                    {filteredEmployees.length === 0 && (
                      <p className="py-6 text-center text-sm text-stone-500">
                        No colleagues found.
                      </p>
                    )}
                  </div>
                </div>
              ) : (
                <div>
                  <label className="mb-2 block text-sm font-medium text-stone-700 dark:text-stone-200">
                    Select department
                  </label>
                  <select
                    value={targetDepartmentId}
                    onChange={(event) =>
                      setTargetDepartmentId(event.target.value)
                    }
                    className="w-full rounded-xl border border-stone-200 bg-white px-3 py-3 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 dark:border-stone-700 dark:bg-stone-800 dark:text-white"
                  >
                    <option value="">Choose a department</option>
                    {departments.map((department) => (
                      <option
                        key={department.id}
                        value={department.id}
                        disabled={
                          conversationType === "DEPARTMENT_DEPARTMENT" &&
                          department.id === user?.employee?.department?.id
                        }
                      >
                        {department.name}
                      </option>
                    ))}
                  </select>

                  {conversationType === "DEPARTMENT_DEPARTMENT" &&
                    !user?.employee?.department && (
                      <p className="mt-2 text-xs text-amber-600">
                        You must belong to a department to start department-to-department communication.
                      </p>
                    )}
                </div>
              )}

              <div className="flex justify-end gap-3 border-t border-stone-100 pt-4 dark:border-stone-800">
                <button
                  type="button"
                  onClick={() => setShowNewConversation(false)}
                  className="rounded-lg border border-stone-200 px-4 py-2.5 text-sm font-medium text-stone-600 hover:bg-stone-50 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={createConversation}
                  disabled={
                    creating ||
                    (conversationType === "DIRECT" && !targetEmployeeId) ||
                    (conversationType !== "DIRECT" && !targetDepartmentId)
                  }
                  className="flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-700 disabled:opacity-50"
                >
                  {creating && (
                    <Loader2 className="animate-spin" size={16} />
                  )}
                  Create conversation
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
