// browser-fs-access ships legacy pickers, but its published types omit them.
import type { FileWithDirectoryAndFileHandle, FileWithHandle } from "browser-fs-access";

declare module "browser-fs-access" {
    export function fileOpenLegacy(
        options?: Parameters<typeof import("browser-fs-access").fileOpen>[0],
    ): Promise<FileWithHandle | FileWithHandle[]>;

    export function directoryOpenLegacy(
        options?: Parameters<typeof import("browser-fs-access").directoryOpen>[0],
    ): Promise<FileWithDirectoryAndFileHandle[] | FileWithHandle[]>;
}
