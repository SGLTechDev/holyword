import rumps
import threading
import tkinter as tk
import json
import random
import os
import sys

try:
    from pynput import keyboard
    PYNPUT_AVAILABLE = True
except ImportError:
    PYNPUT_AVAILABLE = False

VERSES_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "verses.json")

def load_verses():
    with open(VERSES_PATH, "r") as f:
        return json.load(f)

def pick_verse(verses):
    v = random.choice(verses)
    text = v["text"]
    ref = f"{v['book']} {v['chapter']}:{v['verse']} — {v['translation']}"
    return text, ref

class VerseOverlay:
    def __init__(self, text, reference):
        self.text = text
        self.reference = reference

    def show(self):
        root = tk.Tk()
        root.withdraw()

        win = tk.Toplevel(root)
        win.overrideredirect(True)
        win.attributes("-topmost", True)
        win.configure(bg="#0d1117")

        W, H = 720, 320
        sw = win.winfo_screenwidth()
        sh = win.winfo_screenheight()
        x = (sw - W) // 2
        y = (sh - H) // 2
        win.geometry(f"{W}x{H}+{x}+{y}")

        # Gold border frame
        border = tk.Frame(win, bg="#f0a500", bd=0)
        border.place(x=0, y=0, width=W, height=H)

        inner = tk.Frame(border, bg="#0d1117")
        inner.place(x=2, y=2, width=W - 4, height=H - 4)

        # Verse text
        verse_label = tk.Label(
            inner,
            text=self.text,
            font=("Helvetica", 22, "bold"),
            fg="#ffffff",
            bg="#0d1117",
            wraplength=640,
            justify="center",
        )
        verse_label.pack(expand=True, padx=40, pady=(30, 10))

        # Reference
        ref_label = tk.Label(
            inner,
            text=self.reference,
            font=("Helvetica", 14),
            fg="#f0a500",
            bg="#0d1117",
            justify="center",
        )
        ref_label.pack(pady=(0, 6))

        # Dismiss hint
        hint_label = tk.Label(
            inner,
            text="press any key or click to dismiss",
            font=("Helvetica", 11),
            fg="#555555",
            bg="#0d1117",
        )
        hint_label.pack(pady=(0, 14))

        # Fade in
        win.attributes("-alpha", 0.0)

        def fade_in(alpha=0.0):
            alpha = min(alpha + 0.1, 1.0)
            win.attributes("-alpha", alpha)
            if alpha < 1.0:
                win.after(20, fade_in, alpha)

        win.after(10, fade_in)

        def dismiss(event=None):
            win.destroy()
            root.destroy()

        win.bind("<Key>", dismiss)
        win.bind("<Button-1>", dismiss)
        for w in (border, inner, verse_label, ref_label, hint_label):
            w.bind("<Button-1>", dismiss)
            w.bind("<Key>", dismiss)

        win.focus_force()
        win.lift()

        root.mainloop()


class BibleVerseApp(rumps.App):
    def __init__(self):
        super().__init__("✝", quit_button=None)
        self.menu = [
            rumps.MenuItem("Show Verse", callback=self.show_verse),
            None,
            rumps.MenuItem("Quit", callback=self.quit_app),
        ]
        self.verses = load_verses()
        self._overlay_lock = threading.Lock()
        self._start_hotkey_listener()

    def _start_hotkey_listener(self):
        if not PYNPUT_AVAILABLE:
            return

        def on_activate():
            self._trigger_overlay()

        def listen():
            try:
                with keyboard.GlobalHotKeys({"<cmd>+<alt>+b": on_activate}) as h:
                    h.join()
            except Exception as e:
                rumps.notification(
                    "Bible Verse App",
                    "Hotkey unavailable",
                    "Grant Accessibility access in System Settings > Privacy & Security > Accessibility.",
                    sound=False,
                )

        t = threading.Thread(target=listen, daemon=True)
        t.start()

    def _trigger_overlay(self):
        if not self._overlay_lock.acquire(blocking=False):
            return
        try:
            text, ref = pick_verse(self.verses)
            t = threading.Thread(target=self._show_overlay, args=(text, ref), daemon=True)
            t.start()
        finally:
            self._overlay_lock.release()

    def _show_overlay(self, text, ref):
        try:
            VerseOverlay(text, ref).show()
        except Exception:
            pass

    @rumps.clicked("Show Verse")
    def show_verse(self, _):
        self._trigger_overlay()

    def quit_app(self, _):
        rumps.quit_application()


if __name__ == "__main__":
    BibleVerseApp().run()
