import { useEffect, useMemo, useRef } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import Mention from "@tiptap/extension-mention";

const getMemberName = (member) =>
  member.name?.trim() || member.email || "Unknown member";

const ToolbarButton = ({ editor, action, active, children, title }) => (
  <button
    type="button"
    title={title}
    disabled={!editor}
    onClick={() => action(editor)}
    className={`rounded px-2.5 py-1.5 text-sm transition ${
      active
        ? "bg-indigo-100 text-indigo-700"
        : "text-gray-600 hover:bg-gray-200"
    }`}
  >
    {children}
  </button>
);

const createMentionExtension = (members) =>
  Mention.configure({
    HTMLAttributes: {
      class: "ticket-mention",
    },
    suggestion: {
      char: "@",
      items: ({ query }) =>
        members
          .filter((member) => {
            const name = getMemberName(member).toLowerCase();
            const email = (member.email || "").toLowerCase();
            const search = query.toLowerCase();

            return name.includes(search) || email.includes(search);
          })
          .slice(0, 8),

      render: () => {
        let popup;
        let currentProps;
        let selectedIndex = 0;

        const renderItems = () => {
          if (!popup || !currentProps) return;

          popup.replaceChildren();

          currentProps.items.forEach((member, index) => {
            const button = document.createElement("button");
            button.type = "button";
            button.className =
              "block w-full px-3 py-2 text-left text-sm hover:bg-indigo-50";

            if (index === selectedIndex) {
              button.classList.add("bg-indigo-50");
            }

            const name = document.createElement("div");
            name.className = "font-medium text-gray-800";
            name.textContent = getMemberName(member);

            const email = document.createElement("div");
            email.className = "text-xs text-gray-400";
            email.textContent = member.email || "";

            button.append(name, email);

            button.addEventListener("mousedown", (event) => {
              event.preventDefault();
              currentProps.command({
                id: member.id,
                label: getMemberName(member),
              });
            });

            popup.appendChild(button);
          });

          if (currentProps.items.length === 0) {
            const empty = document.createElement("div");
            empty.className = "px-3 py-2 text-xs text-gray-400";
            empty.textContent = "No members found";
            popup.appendChild(empty);
          }

          const rect = currentProps.clientRect?.();

          if (rect) {
            popup.style.left = `${rect.left}px`;
            popup.style.top = `${rect.bottom + 6}px`;
          }
        };

        return {
          onStart: (props) => {
            currentProps = props;
            selectedIndex = 0;

            popup = document.createElement("div");
            popup.className =
              "fixed z-[100] max-h-56 min-w-56 overflow-y-auto rounded-lg border border-gray-200 bg-white py-1 shadow-xl";

            document.body.appendChild(popup);
            renderItems();
          },

          onUpdate: (props) => {
            currentProps = props;
            selectedIndex = 0;
            renderItems();
          },

          onKeyDown: ({ event }) => {
            if (!currentProps?.items?.length) {
              return event.key === "Escape";
            }

            if (event.key === "ArrowDown") {
              selectedIndex = (selectedIndex + 1) % currentProps.items.length;
              renderItems();
              return true;
            }

            if (event.key === "ArrowUp") {
              selectedIndex =
                (selectedIndex - 1 + currentProps.items.length) %
                currentProps.items.length;
              renderItems();
              return true;
            }

            if (event.key === "Enter") {
              const member = currentProps.items[selectedIndex];

              if (member) {
                currentProps.command({
                  id: member.id,
                  label: getMemberName(member),
                });
              }

              return true;
            }

            if (event.key === "Escape") {
              popup?.remove();
              popup = null;
              return true;
            }

            return false;
          },

          onExit: () => {
            popup?.remove();
            popup = null;
            currentProps = null;
          },
        };
      },
    },
  });

const TicketRichTextEditor = ({
  value = "",
  onChange,
  members = [],
  placeholder = "Add a description...",
  editable = true,
}) => {
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const extensions = useMemo(
    () => [
      StarterKit,
      Placeholder.configure({ placeholder }),
      createMentionExtension(members),
    ],
    [members, placeholder],
  );

  const editor = useEditor(
    {
      extensions,
      content: value || "",
      editable,
      onUpdate: ({ editor: currentEditor }) => {
        onChangeRef.current?.(currentEditor.getHTML());
      },
      editorProps: {
        attributes: {
          class:
            "min-h-[180px] px-4 py-3 text-sm leading-6 text-gray-800 outline-none",
        },
      },
    },
    [extensions],
  );

  useEffect(() => {
    if (!editor) return;

    const currentValue = value || "";

    if (!editor.isFocused && editor.getHTML() !== currentValue) {
      editor.commands.setContent(currentValue, {
        emitUpdate: false,
      });
    }
  }, [editor, value]);

  useEffect(() => {
    editor?.setEditable(editable);
  }, [editor, editable]);

  if (!editor) return null;

  return (
    <div className="ticket-rich-editor overflow-hidden rounded-lg border border-gray-300 bg-white focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-100">
      {editable && (
        <div className="flex flex-wrap items-center gap-1 border-b border-gray-200 bg-gray-50 p-2">
          <ToolbarButton
            editor={editor}
            title="Bold"
            active={editor.isActive("bold")}
            action={(instance) => instance.chain().focus().toggleBold().run()}
          >
            <strong>B</strong>
          </ToolbarButton>

          <ToolbarButton
            editor={editor}
            title="Italic"
            active={editor.isActive("italic")}
            action={(instance) => instance.chain().focus().toggleItalic().run()}
          >
            <em>I</em>
          </ToolbarButton>

          <ToolbarButton
            editor={editor}
            title="Strike"
            active={editor.isActive("strike")}
            action={(instance) => instance.chain().focus().toggleStrike().run()}
          >
            <s>S</s>
          </ToolbarButton>

          <span className="mx-1 h-5 w-px bg-gray-300" />

          <ToolbarButton
            editor={editor}
            title="Bullet list"
            active={editor.isActive("bulletList")}
            action={(instance) =>
              instance.chain().focus().toggleBulletList().run()
            }
          >
            • List
          </ToolbarButton>

          <ToolbarButton
            editor={editor}
            title="Numbered list"
            active={editor.isActive("orderedList")}
            action={(instance) =>
              instance.chain().focus().toggleOrderedList().run()
            }
          >
            1. List
          </ToolbarButton>

          <span className="mx-1 h-5 w-px bg-gray-300" />

          <ToolbarButton
            editor={editor}
            title="Heading 2"
            active={editor.isActive("heading", { level: 2 })}
            action={(instance) =>
              instance.chain().focus().toggleHeading({ level: 2 }).run()
            }
          >
            H2
          </ToolbarButton>

          <ToolbarButton
            editor={editor}
            title="Blockquote"
            active={editor.isActive("blockquote")}
            action={(instance) =>
              instance.chain().focus().toggleBlockquote().run()
            }
          >
            Quote
          </ToolbarButton>

          <ToolbarButton
            editor={editor}
            title="Undo"
            action={(instance) => instance.chain().focus().undo().run()}
          >
            ↶
          </ToolbarButton>

          <ToolbarButton
            editor={editor}
            title="Redo"
            action={(instance) => instance.chain().focus().redo().run()}
          >
            ↷
          </ToolbarButton>
        </div>
      )}

      <EditorContent editor={editor} />

      {editable && (
        <div className="border-t border-gray-100 px-3 py-2 text-[11px] text-gray-400">
          Type @ to mention an organization member.
        </div>
      )}
    </div>
  );
};

export default TicketRichTextEditor;
