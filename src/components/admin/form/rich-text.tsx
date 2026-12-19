"use client";

import { askText } from "@/components/dialog";
import { useEffect, useRef, useState } from "react";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import { Mark, mergeAttributes } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import Placeholder from "@tiptap/extension-placeholder";
import { Table, TableCell, TableHeader, TableRow } from "@tiptap/extension-table";
import Youtube from "@tiptap/extension-youtube";
import {
  AlignCenter, AlignLeft, AlignRight, ArrowLeftRight, Bold, Code2, FileText, Trash2, Heading2, Heading3, Heading4, ImagePlus, Italic, Link2, List, ListOrdered, Maximize2, Minimize2, Minus, Quote, Redo2, RemoveFormatting, Strikethrough, Table as TableIcon, Underline, Undo2, Clapperboard as YoutubeIcon,
} from "lucide-react";
import { MediaPicker, UploadBar, uploadMany, type Progress } from "@/components/admin/form/media-field";
import { cn } from "@/lib/utils";

/** Keeps altitude markup from the old site (<span class="measurement" data-meters>) so feet are still added. */
const Measurement = Mark.create({
  name: "measurement",
  addAttributes: () => ({ meters: { default: null, parseHTML: (el) => el.getAttribute("data-meters"), renderHTML: (a) => (a.meters ? { "data-meters": a.meters } : {}) } }),
  parseHTML: () => [{ tag: "span.measurement" }],
  renderHTML: ({ HTMLAttributes }) => ["span", mergeAttributes({ class: "measurement" }, HTMLAttributes), 0],
});

/**
 * Photos can be sized (small, medium, large, full) and placed left or right with
 * the text wrapping around them, or centred. Both are saved as classes
 * (img-sm/md/lg, img-left/right/center) that the site's styles understand.
 */
const SizedImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      size: { default: null, parseHTML: (el) => el.className.match(/\bimg-(sm|md|lg)\b/)?.[1] ?? null, renderHTML: (a) => (a.size ? { class: `img-${a.size}` } : {}) },
      align: { default: null, parseHTML: (el) => el.className.match(/\bimg-(left|right|center)\b/)?.[1] ?? null, renderHTML: (a) => (a.align ? { class: `img-${a.align}` } : {}) },
    };
  },
});

/**
 * The writing editor used for blogs, pages and trip text. It feels like a
 * word processor, and produces clean HTML that matches the site's styles.
 */
export function RichText({ value, onChange, minimal }: { value: string; onChange: (html: string) => void; minimal?: boolean }) {
  const [source, setSource] = useState(false);
  const [picker, setPicker] = useState<"insert" | "replace" | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [full, setFull] = useState(false);
  const last = useRef(value);
  const editorRef = useRef<Editor | null>(null);

  /** Photos dropped or pasted into the text are uploaded and placed where they were dropped. */
  const dropPhotos = (files: File[], pos?: number) => {
    const photos = files.filter((f) => f.type.startsWith("image/"));
    if (!photos.length || minimal) return false;
    setProblem(null);
    void uploadMany(photos, { onProgress: setProgress }).then(({ done, errors }) => {
      const ed = editorRef.current;
      if (ed && done.length) {
        const chain = ed.chain().focus();
        if (pos !== undefined) chain.setTextSelection(pos);
        done.forEach((m) => chain.setImage({ src: m.src, alt: m.alt, width: m.width || undefined, height: m.height || undefined } as never));
        chain.run();
      }
      if (errors.length) setProblem(errors.join(" "));
    });
    return true;
  };

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3, 4] }, link: { openOnClick: false, autolink: true, defaultProtocol: "https" } }),
      SizedImage.configure({ inline: false }),
      Placeholder.configure({ placeholder: minimal ? "Write here…" : "Start writing. Use headings (H2) to break it into sections." }),
      Table.configure({ resizable: false }),
      TableRow,
      TableHeader,
      TableCell,
      Youtube.configure({ nocookie: true, modestBranding: true, width: 720, height: 405 }),
      Measurement,
    ],
    content: value,
    editorProps: {
      attributes: { class: cn("prose-admin min-h-40 px-4 py-3 focus:outline-none", !minimal && "min-h-72") },
      handleDrop: (view, event, _slice, moved) => {
        if (moved || !event.dataTransfer?.files.length) return false;
        const at = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos;
        if (!dropPhotos([...event.dataTransfer.files], at)) return false;
        event.preventDefault();
        return true;
      },
      handlePaste: (_view, event) => {
        const files = [...(event.clipboardData?.files ?? [])];
        if (!files.length || !dropPhotos(files)) return false;
        event.preventDefault();
        return true;
      },
    },
    onUpdate: ({ editor }) => {
      const html = editor.isEmpty ? "" : editor.getHTML();
      last.current = html;
      onChange(html);
    },
  });

  useEffect(() => { editorRef.current = editor; }, [editor]);

  // Full-screen writing: the page behind stops scrolling, and Esc closes it.
  useEffect(() => {
    if (!full) return;
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.querySelector("[role=dialog]")) setFull(false); };
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = before; window.removeEventListener("keydown", onKey); };
  }, [full]);

  // When the value changes from outside (e.g. an older version restored), show it.
  useEffect(() => {
    if (editor && value !== last.current) {
      last.current = value;
      editor.commands.setContent(value, { emitUpdate: false });
    }
  }, [editor, value]);

  const words = useEditorState({ editor, selector: (s) => (s.editor ? s.editor.getText().split(/\s+/).filter(Boolean).length : 0) }) ?? 0;

  return (
    // overflow-clip (not hidden) keeps the rounded corners and still lets the toolbar stick while scrolling.
    <div
      className={cn("rounded-2xl border border-line bg-card focus-within:border-pine", full ? "fixed inset-0 z-50 overflow-y-auto rounded-none border-0" : "overflow-clip")}
      style={full ? ({ "--editor-sticky": "0px" } as React.CSSProperties) : undefined}
    >
      {editor ? <Toolbar editor={editor} minimal={minimal} source={source} setSource={setSource} onImage={() => setPicker("insert")} onReplaceImage={() => setPicker("replace")} full={full} setFull={setFull} /> : <div className="h-11 border-b border-line" />}
      {source ? (
        <textarea
          value={value}
          onChange={(e) => { last.current = e.target.value; onChange(e.target.value); }}
          spellCheck={false}
          rows={18}
          className="block w-full resize-y bg-card px-4 py-3 font-mono text-xs leading-relaxed focus:outline-none"
          aria-label="HTML source"
        />
      ) : (
        <EditorContent editor={editor} className={cn(full && "mx-auto w-full max-w-3xl py-6")} />
      )}
      {!minimal ? <div className="border-t border-line px-4 py-1.5 text-right text-xs text-muted">{words.toLocaleString()} words · about {Math.max(1, Math.round(words / 220))} min read</div> : null}
      {progress ? <div className="border-t border-line p-2"><UploadBar progress={progress} /></div> : null}
      {problem ? <p className="border-t border-line bg-red-50 px-4 py-2 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-200" role="alert">{problem}</p> : null}
      {picker && editor ? (
        <MediaPicker
          title={picker === "replace" ? "Replace photo" : "Insert photos"}
          onClose={() => setPicker(null)}
          onPick={(items) => {
            if (picker === "replace") {
              const m = items[0];
              const alt = (editor.getAttributes("image").alt as string | undefined) || m.alt;
              editor.chain().focus().updateAttributes("image", { src: m.src, alt, width: m.width || null, height: m.height || null }).run();
            } else {
              items.forEach((m) => editor.chain().focus().setImage({ src: m.src, alt: m.alt, width: m.width || undefined, height: m.height || undefined } as never).run());
            }
            setPicker(null);
          }}
          multiple={picker === "insert"}
        />
      ) : null}
    </div>
  );
}

function Toolbar({ editor, minimal, source, setSource, onImage, onReplaceImage, full, setFull }: { editor: Editor; minimal?: boolean; source: boolean; setSource: (b: boolean) => void; onImage: () => void; onReplaceImage: () => void; full: boolean; setFull: (b: boolean) => void }) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      h2: e.isActive("heading", { level: 2 }),
      h3: e.isActive("heading", { level: 3 }),
      h4: e.isActive("heading", { level: 4 }),
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      underline: e.isActive("underline"),
      strike: e.isActive("strike"),
      link: e.isActive("link"),
      bullet: e.isActive("bulletList"),
      ordered: e.isActive("orderedList"),
      quote: e.isActive("blockquote"),
      table: e.isActive("table"),
      image: e.isActive("image"),
      imgSize: (e.getAttributes("image").size as string | null) ?? null,
      imgAlign: (e.getAttributes("image").align as string | null) ?? null,
      undo: e.can().undo(),
      redo: e.can().redo(),
    }),
  });
  const c = () => editor.chain().focus();
  const link = async () => {
    const prev = editor.getAttributes("link").href as string | undefined;
    const url = await askText({ title: prev ? "Change the link" : "Add a link", body: "A page on this site (e.g. /trip/everest-base-camp-trek/) or a full address (https://…). Leave empty to remove the link.", label: "Link address", placeholder: "/trip/everest-base-camp-trek/", initial: prev ?? "", required: false, confirm: prev ? "Update link" : "Add link" });
    if (url === null) return;
    if (!url) c().extendMarkRange("link").unsetLink().run();
    else c().extendMarkRange("link").setLink({ href: url.trim() }).run();
  };
  const youtube = async () => {
    const url = await askText({ title: "Add a YouTube video", label: "YouTube link", placeholder: "https://www.youtube.com/watch?v=…", confirm: "Add video" });
    if (url) c().setYoutubeVideo({ src: url }).run();
  };
  return (
    // Stays visible just under the editor's top bar while a long text is scrolled (height measured by the editor).
    <div className="sticky z-20 flex flex-wrap items-center gap-0.5 border-b border-line bg-[color-mix(in_oklab,var(--pine)_3%,var(--card))] px-2 py-1.5 shadow-[0_1px_0_var(--line)]" style={{ top: "var(--editor-sticky, 0px)" }} role="toolbar" aria-label="Formatting">
      {!minimal ? (
        <>
          <Btn on={s.h2} label="Heading" onClick={() => c().toggleHeading({ level: 2 }).run()}><Heading2 /></Btn>
          <Btn on={s.h3} label="Sub-heading" onClick={() => c().toggleHeading({ level: 3 }).run()}><Heading3 /></Btn>
          <Btn on={s.h4} label="Small heading" onClick={() => c().toggleHeading({ level: 4 }).run()}><Heading4 /></Btn>
          <Sep />
        </>
      ) : null}
      <Btn on={s.bold} label="Bold (Ctrl+B)" onClick={() => c().toggleBold().run()}><Bold /></Btn>
      <Btn on={s.italic} label="Italic (Ctrl+I)" onClick={() => c().toggleItalic().run()}><Italic /></Btn>
      <Btn on={s.underline} label="Underline (Ctrl+U)" onClick={() => c().toggleUnderline().run()}><Underline /></Btn>
      <Btn on={s.strike} label="Strikethrough" onClick={() => c().toggleStrike().run()}><Strikethrough /></Btn>
      <Btn on={s.link} label="Link" onClick={link}><Link2 /></Btn>
      <Sep />
      <Btn on={s.bullet} label="Bullet list" onClick={() => c().toggleBulletList().run()}><List /></Btn>
      <Btn on={s.ordered} label="Numbered list" onClick={() => c().toggleOrderedList().run()}><ListOrdered /></Btn>
      <Btn on={s.quote} label="Quote" onClick={() => c().toggleBlockquote().run()}><Quote /></Btn>
      <Btn label="Clear formatting" onClick={() => c().unsetAllMarks().clearNodes().run()}><RemoveFormatting /></Btn>
      {!minimal ? (
        <>
          <Sep />
          <Btn label="Photo" onClick={onImage}><ImagePlus /></Btn>
          <Btn label="YouTube video" onClick={youtube}><YoutubeIcon /></Btn>
          <Btn on={s.table} label="Table" onClick={() => (s.table ? undefined : c().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run())}><TableIcon /></Btn>
          <Btn label="Divider" onClick={() => c().setHorizontalRule().run()}><Minus /></Btn>
          {s.image ? (
            <span className="ml-1 flex flex-wrap items-center gap-1 rounded-lg bg-pine/10 px-1.5 py-1 text-xs">
              <span className="px-1 font-semibold text-pine">Photo:</span>
              <span className="inline-flex overflow-hidden rounded-md border border-line bg-card" role="group" aria-label="Photo size">
                {([["sm", "S", "Small (40% wide)"], ["md", "M", "Medium (60% wide)"], ["lg", "L", "Large (80% wide)"], [null, "Full", "Full width"]] as const).map(([v, l, t]) => (
                  <button key={l} type="button" title={t} aria-label={t} aria-pressed={s.imgSize === v} onMouseDown={(e) => e.preventDefault()} onClick={() => c().updateAttributes("image", { size: v }).run()} className={cn("px-2 py-1 font-semibold", s.imgSize === v ? "bg-pine text-white" : "hover:bg-pine/10")}>{l}</button>
                ))}
              </span>
              <span className="inline-flex overflow-hidden rounded-md border border-line bg-card" role="group" aria-label="Photo position">
                {([["left", AlignLeft, "Left, text wraps around"], ["center", AlignCenter, "Centred"], ["right", AlignRight, "Right, text wraps around"]] as const).map(([v, Icon, t]) => {
                  const on = s.imgAlign === v || (v === "center" && !s.imgAlign);
                  return <button key={v} type="button" title={t} aria-label={t} aria-pressed={on} onMouseDown={(e) => e.preventDefault()} onClick={() => c().updateAttributes("image", { align: v === "center" ? null : v, ...(v !== "center" && !s.imgSize ? { size: "md" } : {}) }).run()} className={cn("grid place-items-center px-1.5 py-1 [&_svg]:size-3.5", on ? "bg-pine text-white" : "hover:bg-pine/10")}><Icon /></button>;
                })}
              </span>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={onReplaceImage} className="inline-flex items-center gap-1 rounded-md border border-line bg-card px-2 py-1 font-semibold hover:border-pine"><ArrowLeftRight className="size-3" /> Replace</button>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={async () => {
                const alt = await askText({ title: "Describe this photo", body: "Google and screen readers use it, e.g. \"Trekkers crossing a suspension bridge near Namche Bazaar\".", label: "Description", initial: String(editor.getAttributes("image").alt ?? ""), required: false, confirm: "Save description" });
                if (alt !== null) c().updateAttributes("image", { alt: alt.trim() }).run();
              }} className="inline-flex items-center gap-1 rounded-md border border-line bg-card px-2 py-1 font-semibold hover:border-pine"><FileText className="size-3" /> Description</button>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => c().deleteSelection().run()} className="inline-flex items-center gap-1 rounded-md border border-line bg-card px-2 py-1 font-semibold text-red-700 hover:border-red-300 dark:text-red-300"><Trash2 className="size-3" /> Remove</button>
            </span>
          ) : null}
          {s.table ? (
            <span className="ml-1 flex flex-wrap gap-1 text-xs">
              {[
                ["+ row", () => c().addRowAfter().run()],
                ["+ column", () => c().addColumnAfter().run()],
                ["− row", () => c().deleteRow().run()],
                ["− column", () => c().deleteColumn().run()],
                ["Delete table", () => c().deleteTable().run()],
              ].map(([l, fn]) => (
                <button key={l as string} type="button" onClick={fn as () => void} className="rounded-md border border-line bg-card px-2 py-1 font-semibold hover:border-pine">{l as string}</button>
              ))}
            </span>
          ) : null}
        </>
      ) : null}
      <span className="ml-auto flex items-center gap-0.5">
        <Btn label="Undo (Ctrl+Z)" disabled={!s.undo} onClick={() => c().undo().run()}><Undo2 /></Btn>
        <Btn label="Redo" disabled={!s.redo} onClick={() => c().redo().run()}><Redo2 /></Btn>
        <Btn on={source} label={source ? "Back to the editor" : "Edit HTML"} onClick={() => setSource(!source)}><Code2 /></Btn>
        <Btn on={full} label={full ? "Exit full screen (Esc)" : "Full screen writing"} onClick={() => setFull(!full)}>{full ? <Minimize2 /> : <Maximize2 />}</Btn>
      </span>
    </div>
  );
}

function Btn({ on, label, onClick, disabled, children }: { on?: boolean; label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      disabled={disabled}
      aria-pressed={on}
      aria-label={label}
      title={label}
      className={cn("grid size-8 place-items-center rounded-lg [&_svg]:size-4", on ? "bg-pine text-white" : "text-ink-soft hover:bg-pine/10 hover:text-pine", disabled && "opacity-30")}
    >
      {children}
    </button>
  );
}

const Sep = () => <span className="mx-1 h-5 w-px bg-line" aria-hidden />;
