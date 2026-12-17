// /sift <credits|tide|journal> (command/SiftCommand.java). Bedrock custom commands need a namespace, so it is
// /sift_unbound:sift, which Bedrock also lets you type as /sift. "journal" opens the advancement journal (Bedrock has no
// advancement screen for add-ons).
import { CommandPermissionLevel, CustomCommandParamType, CustomCommandStatus, Player, StartupEvent, system } from "@minecraft/server";
import { openJournal } from "./journal";
import { currentTide } from "./tides";
import { tr } from "./util";

export function registerCommands(e: StartupEvent) {
	const reg = e.customCommandRegistry;
	reg.registerEnum("sift_unbound:sift_action", ["credits", "tide", "journal"]);
	reg.registerCommand(
		{
			name: "sift_unbound:sift",
			description: "sift_unbound.cmd.sift",
			permissionLevel: CommandPermissionLevel.Any,
			cheatsRequired: false,
			mandatoryParameters: [{ type: CustomCommandParamType.Enum, name: "sift_unbound:sift_action" }],
		},
		(origin, action: string) => {
			const who = origin.initiator ?? origin.sourceEntity;
			const tell = (msg: Parameters<Player["sendMessage"]>[0]) => {
				if (who instanceof Player) system.run(() => who.sendMessage(msg));
			};
			if (action === "credits") {
				tell(tr("commands.sift_unbound.credits"));
				return { status: CustomCommandStatus.Success };
			}
			if (action === "tide") {
				const t = currentTide();
				tell(tr("message.sift_unbound.tide", tr(`tide.sift_unbound.${t}`)));
				return { status: CustomCommandStatus.Success, message: t };
			}
			if (who instanceof Player) {
				system.run(() => void openJournal(who));
				return { status: CustomCommandStatus.Success };
			}
			return { status: CustomCommandStatus.Failure, message: "Only a player can open the journal." };
		},
	);
}
