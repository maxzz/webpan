import { useId, type ReactNode } from "react";
import { useSnapshot } from "valtio";
import { appSettings, WelcomeTransition, type PlayerGroupingMode } from "@/store/1-ui-settings";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/shadcn/select";
import { OptionLabel } from "./8-option-label";

export function Tab_General() {
    return (
        <div className="flex flex-col gap-2">
            <SubHeader>Welcome page</SubHeader>
            <WelcomeTransitionSelect />

            <SubHeader>Player defaults</SubHeader>
            <PlayerGroupingSelect />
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

//---------------------------------------------------------------------------

function WelcomeTransitionSelect() {
    const { welcomeTransition } = useSnapshot(appSettings);
    const id = useId();

    return (
        <div className="flex items-center justify-between gap-4">
            <OptionLabel
                htmlFor={id}
                tip={<>
                    <div><b>Split into quarters:</b> the Welcome page splits into four quarters that fly out to the corners.</div>
                    <div><b>Sliding doors:</b> the Welcome page parts in the middle like a pair of sliding doors.</div>
                </>}
            >
                Welcome page transition
            </OptionLabel>

            <Select value={welcomeTransition} onValueChange={(value) => { appSettings.welcomeTransition = value as WelcomeTransition; }}>
                <SelectTrigger id={id} className="min-w-36" size="sm">
                    <SelectValue />
                </SelectTrigger>

                <SelectContent position="popper" align="end">
                    {TRANSITION_ITEMS.map(
                        ([label, value]) => (
                            <SelectItem value={value} key={value}>
                                {label}
                            </SelectItem>
                        )
                    )}
                </SelectContent>
            </Select>
        </div>
    );
}

const TRANSITION_ITEMS: readonly (readonly [label: string, value: WelcomeTransition])[] = [
    ["Split into quarters", WelcomeTransition.quadrants],
    ["Sliding doors", WelcomeTransition.doors],
];

//---------------------------------------------------------------------------

function PlayerGroupingSelect() {
    const { groupingMode } = useSnapshot(appSettings).playerDefaults;
    const id = useId();

    return (
        <div className="flex items-center justify-between gap-4">
            <OptionLabel
                htmlFor={id}
                tip="Grouping applied to newly opened files: A groups frames by name prefix, B puts all frames into a single naturally sorted sequence, C keeps JSON order. An already-open document keeps its own grouping, which can be changed in the Preview header."
            >
                Default Pixi grouping
            </OptionLabel>

            <Select value={groupingMode} onValueChange={(value) => { appSettings.playerDefaults.groupingMode = value as PlayerGroupingMode; }}>
                <SelectTrigger id={id} className="min-w-36" size="sm">
                    <SelectValue />
                </SelectTrigger>

                <SelectContent position="popper" align="end">
                    {GROUPING_ITEMS.map(
                        ([label, value]) => (
                            <SelectItem value={value} key={value}>
                                {label}
                            </SelectItem>
                        )
                    )}
                </SelectContent>
            </Select>
        </div>
    );
}

const GROUPING_ITEMS: readonly (readonly [label: string, value: PlayerGroupingMode])[] = [
    ["A — Group by prefix", 'A'],
    ["B — Single sorted sequence", 'B'],
    ["C — JSON order", 'C'],
];
