// True only in the phone build. Vite replaces it with a plain value, so the desktop build drops all phone code.
export const MOBILE = import.meta.env.VITE_MOBILE === "1";
