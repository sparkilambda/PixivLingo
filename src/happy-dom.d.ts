interface HappyDOMWindow {
  setURL: (next: string) => void;
}

interface Window {
  happyDOM: HappyDOMWindow;
}
