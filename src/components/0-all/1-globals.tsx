import { ConfirmationDialog } from "@/components/4-dialogs/8-1-confirmation/0-confirmation-dialog";
import { LoginDialog } from "@/components/4-dialogs/8-2-login/0-login-dialog";
import { OptionsDialog } from "@/components/4-dialogs/8-3-options/0-options-dialog";
import { ExportDialog } from "@/components/4-dialogs/9-export/0-export-dialog";
import { FramesInfoDialog } from "@/components/4-dialogs/10-frames-info/0-frames-info-dialog";

export function AllDialogs() {
    return (<>
        <ConfirmationDialog />
        <LoginDialog />
        <OptionsDialog />
        <ExportDialog />
        <FramesInfoDialog />
    </>);
}
