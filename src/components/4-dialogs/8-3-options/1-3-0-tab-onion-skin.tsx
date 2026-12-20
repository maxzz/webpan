import { type ReactNode } from "react";
import { BackwardCountRow, ForwardCountRow, FutureColorRow, MaxOpacityRow, PastColorRow, RawSourceRow, SkinPositionRow } from "@/components/4-dialogs/8-3-options/1-3-1-onion-skin-body";

export function Tab_OnionSkin() {
    return (
        <div className="flex flex-col gap-2">
            <SubHeader>Range</SubHeader>
            <BackwardCountRow />
            <ForwardCountRow />

            <SubHeader>Look</SubHeader>
            <MaxOpacityRow />
            <PastColorRow />
            <FutureColorRow />
            <SkinPositionRow />

            <SubHeader>GIF raw patches</SubHeader>
            <RawSourceRow />
        </div>
    );
}

function SubHeader({ children }: { children: ReactNode; }) {
    return (
        <div className="pt-2 text-muted-foreground border-b">
            {children}
        </div>
    );
}
