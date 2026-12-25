/** Make a typed name safe to save. `extension` is removed if the user typed it too. May return an empty string. */
export function cleanFileName(typed: string, extension: string): string {
    const name = typed.trim();
    const base = name.toLowerCase().endsWith(extension) ? name.slice(0, -extension.length) : name;
    return base
        .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_')
        .replace(/[. ]+$/, ''); // Windows doesn't allow names ending with a dot or a space
}
