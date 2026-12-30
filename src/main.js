
import {
    world,
    system,
    InputButton,
    ButtonState,
    CommandPermissionLevel,
    CustomCommandParamType,
    EasingType
} from "@minecraft/server";

import { ActionFormData } from "@minecraft/server-ui";

// ==========================================
// ZOOM+ | FAISAL_XD
// ==========================================

const SNEAK_WINDOW = 10;

const ZOOM_LEVELS = [2, 3, 4, 5, 6];

const ZOOM_FOV = {
    2: 50,
    3: 45,
    4: 40,
    5: 35,
    6: 30
};

const TRANSITIONS = ["Smooth", "Instant", "Cinematic"];

const ACTIVATION_METHODS = [
    "Double Sneak",
    "Triple Sneak",
    "Command Only",
    "Menu Only"
];

const PRESETS = {
    Default: { level: 3, transition: "Smooth" },
    PvP: { level: 2, transition: "Instant" },
    Recording: { level: 4, transition: "Smooth" },
    Cinematic: { level: 5, transition: "Cinematic" },
    Custom: null
};

const PRESET_NAMES = [
    "Default",
    "PvP",
    "Recording",
    "Cinematic",
    "Custom"
];

const SETTINGS_PROPERTY = "faisalxd:zoom_settings";

const playerSettings = new Map();
const sneakTimes = new Map();
const tripleSneakTimes = new Map();

// ==========================================
// DEFAULT SETTINGS
// ==========================================

function createDefaultSettings() {
    return {
        zoom: false,
        level: 3,
        transition: "Smooth",
        activation: "Double Sneak",
        hud: true,
        preset: "Default"
    };
}

function isValidLevel(level) {
    return ZOOM_LEVELS.includes(level);
}

function isValidTransition(value) {
    return TRANSITIONS.includes(value);
}

function isValidActivation(value) {
    return ACTIVATION_METHODS.includes(value);
}

function isValidPreset(value) {
    return PRESET_NAMES.includes(value);
}

// ==========================================
// PLAYER SETTINGS MEMORY
// ==========================================

function saveSettings(player, settings) {
    try {
        const saved = {
            level: settings.level,
            transition: settings.transition,
            activation: settings.activation,
            hud: settings.hud,
            preset: settings.preset
        };

        player.setDynamicProperty(
            SETTINGS_PROPERTY,
            JSON.stringify(saved)
        );
    } catch (error) {
        console.warn("[Zoom+] Settings save error: " + error);
    }
}

function getSettings(player) {
    let settings = playerSettings.get(player.id);

    if (settings) return settings;

    settings = createDefaultSettings();

    try {
        const stored = player.getDynamicProperty(
            SETTINGS_PROPERTY
        );

        if (typeof stored === "string") {
            const parsed = JSON.parse(stored);

            if (isValidLevel(parsed.level)) {
                settings.level = parsed.level;
            }

            if (isValidTransition(parsed.transition)) {
                settings.transition = parsed.transition;
            }

            if (isValidActivation(parsed.activation)) {
                settings.activation = parsed.activation;
            }

            if (typeof parsed.hud === "boolean") {
                settings.hud = parsed.hud;
            }

            if (isValidPreset(parsed.preset)) {
                settings.preset = parsed.preset;
            }
        }
    } catch (error) {
        console.warn("[Zoom+] Settings load error: " + error);
    }

    settings.zoom = false;

    playerSettings.set(player.id, settings);

    return settings;
}

// ==========================================
// TRANSITIONS
// ==========================================

function getEaseOptions(settings) {
    if (settings.transition === "Instant") {
        return undefined;
    }

    if (settings.transition === "Cinematic") {
        return {
            easeTime: 1.2,
            easeType: EasingType.InOutSine
        };
    }

    return {
        easeTime: 0.45,
        easeType: EasingType.InOutSine
    };
}

// ==========================================
// ACTIONBAR HUD
// ==========================================

function updateZoomHud(player, settings) {
    try {
        if (settings.zoom && settings.hud) {
            player.onScreenDisplay.setActionBar(
                "§bZOOM+ §8| §f" + settings.level + "X"
            );
        } else {
            player.onScreenDisplay.setActionBar("");
        }
    } catch (error) {
        console.warn("[Zoom+] HUD error: " + error);
    }
}

// ==========================================
// FOV
// ==========================================

function getZoomFov(level) {
    return ZOOM_FOV[level] ?? ZOOM_FOV[3];
}

function applyCurrentZoom(player, settings) {
    try {
        const fov = getZoomFov(settings.level);
        const easeOptions = getEaseOptions(settings);

        if (easeOptions) {
            player.camera.setFov({
                fov,
                easeOptions
            });
        } else {
            player.camera.setFov({ fov });
        }

        settings.zoom = true;

        updateZoomHud(player, settings);

    } catch (error) {
        console.warn("[Zoom+] Enable/update error: " + error);
    }
}

function enableZoom(player) {
    const settings = getSettings(player);
    applyCurrentZoom(player, settings);
}

function disableZoom(player) {
    const settings = getSettings(player);

    try {
        const easeOptions = getEaseOptions(settings);

        if (easeOptions) {
            player.camera.setFov({ easeOptions });
        } else {
            player.camera.setFov();
        }

        settings.zoom = false;

        updateZoomHud(player, settings);

    } catch (error) {
        console.warn("[Zoom+] Disable error: " + error);
    }
}

function toggleZoom(player) {
    const settings = getSettings(player);

    if (settings.zoom) {
        disableZoom(player);
    } else {
        enableZoom(player);
    }
}

// ==========================================
// PRESETS / SMART ZOOM
// ==========================================

function applyPreset(settings, presetName) {
    if (!isValidPreset(presetName)) return;

    settings.preset = presetName;

    const preset = PRESETS[presetName];

    if (preset) {
        settings.level = preset.level;
        settings.transition = preset.transition;
    }
}

function selectPreset(player, settings, presetName) {
    applyPreset(settings, presetName);
    saveSettings(player, settings);

    if (settings.zoom) {
        applyCurrentZoom(player, settings);
    }
}

// ==========================================
// SETTINGS CONTROLS
// ==========================================

function setZoomLevel(player, settings, level) {
    if (!isValidLevel(level)) return;

    settings.level = level;
    settings.preset = "Custom";

    saveSettings(player, settings);

    if (settings.zoom) {
        applyCurrentZoom(player, settings);
    }
}

function setTransition(player, settings, transition) {
    if (!isValidTransition(transition)) return;

    settings.transition = transition;
    settings.preset = "Custom";

    saveSettings(player, settings);

    if (settings.zoom) {
        applyCurrentZoom(player, settings);
    }
}

function setActivation(player, settings, activation) {
    if (!isValidActivation(activation)) return;

    settings.activation = activation;

    sneakTimes.delete(player.id);
    tripleSneakTimes.delete(player.id);

    saveSettings(player, settings);
}

// ==========================================
// DOUBLE / TRIPLE SNEAK
// ==========================================

world.afterEvents.playerButtonInput.subscribe(
    (event) => {

        if (
            event.button !== InputButton.Sneak ||
            event.newButtonState !== ButtonState.Pressed
        ) {
            return;
        }

        const player = event.player;
        const settings = getSettings(player);
        const now = system.currentTick;

        if (settings.activation === "Double Sneak") {
            const previous = sneakTimes.get(player.id);

            if (
                previous !== undefined &&
                now - previous <= SNEAK_WINDOW
            ) {
                sneakTimes.delete(player.id);

                system.run(() => toggleZoom(player));
                return;
            }

            sneakTimes.set(player.id, now);
            return;
        }

        if (settings.activation === "Triple Sneak") {
            const previous = tripleSneakTimes.get(player.id);

            let count = 1;

            if (
                previous &&
                now - previous.tick <= SNEAK_WINDOW
            ) {
                count = previous.count + 1;
            }

            if (count >= 3) {
                tripleSneakTimes.delete(player.id);

                system.run(() => toggleZoom(player));
                return;
            }

            tripleSneakTimes.set(player.id, {
                tick: now,
                count
            });
        }
    },
    {
        buttons: [InputButton.Sneak],
        state: ButtonState.Pressed
    }
);

// ==========================================
// SETTINGS MENU
// ==========================================

function openZoomMenu(player) {
    const settings = getSettings(player);

    const status = settings.zoom
        ? "§a● ACTIVE"
        : "§c● INACTIVE";

    const hudStatus = settings.hud
        ? "§aON"
        : "§cOFF";

    const form = new ActionFormData()
        .title("§l§bZOOM§f+")
        .body(
            "§8━━━━━━━━━━━━━━━━━━\n" +
            "§bCAMERA SETTINGS\n" +
            "§8━━━━━━━━━━━━━━━━━━\n\n" +
            "§fStatus: " + status + "\n" +
            "§fZoom Level: §b" + settings.level + "X\n" +
            "§fPreset: §b" + settings.preset + "\n" +
            "§fTransition: §b" + settings.transition + "\n" +
            "§fActivation: §b" + settings.activation + "\n" +
            "§fActionbar HUD: " + hudStatus + "\n\n" +
            "§8━━━━━━━━━━━━━━━━━━\n" +
            "§bCONTROLS\n" +
            "§7Double/Triple Sneak or use the menu.\n" +
            "§7Command toggle: /faisalxd:zoom toggle\n\n" +
            "§8━━━━━━━━━━━━━━━━━━\n" +
            "§7Choose an option below."
        )
        .button(
            settings.activation === "Command Only"
                ? "§eUSE COMMAND TO TOGGLE"
                : settings.zoom
                    ? "§cDISABLE ZOOM"
                    : "§aENABLE ZOOM"
        )
        .button("§bPRESET: §f" + settings.preset)
        .button("§bZOOM LEVEL: §f" + settings.level + "X")
        .button("§bTRANSITION: §f" + settings.transition)
        .button("§bACTIVATION: §f" + settings.activation)
        .button(
            settings.hud
                ? "§bACTIONBAR HUD: §aON"
                : "§bACTIONBAR HUD: §cOFF"
        )
        .button("§8CLOSE MENU");

    form.show(player).then((response) => {
        if (response.canceled) return;

        const selection = response.selection;

        if (selection === 0) {
            if (settings.activation === "Command Only") {
                player.sendMessage(
                    "§b[Zoom+] §fUse §e/faisalxd:zoom toggle §fto toggle zoom."
                );
            } else {
                toggleZoom(player);
            }

            system.run(() => openZoomMenu(player));
            return;
        }

        if (selection === 1) {
            const currentIndex =
                PRESET_NAMES.indexOf(settings.preset);

            const nextIndex =
                (currentIndex + 1) % PRESET_NAMES.length;

            selectPreset(
                player,
                settings,
                PRESET_NAMES[nextIndex]
            );

            system.run(() => openZoomMenu(player));
            return;
        }

        if (selection === 2) {
            const currentIndex =
                ZOOM_LEVELS.indexOf(settings.level);

            const nextIndex =
                (currentIndex + 1) % ZOOM_LEVELS.length;

            setZoomLevel(
                player,
                settings,
                ZOOM_LEVELS[nextIndex]
            );

            system.run(() => openZoomMenu(player));
            return;
        }

        if (selection === 3) {
            const currentIndex =
                TRANSITIONS.indexOf(settings.transition);

            const nextIndex =
                (currentIndex + 1) % TRANSITIONS.length;

            setTransition(
                player,
                settings,
                TRANSITIONS[nextIndex]
            );

            system.run(() => openZoomMenu(player));
            return;
        }

        if (selection === 4) {
            const currentIndex =
                ACTIVATION_METHODS.indexOf(settings.activation);

            const nextIndex =
                (currentIndex + 1) % ACTIVATION_METHODS.length;

            setActivation(
                player,
                settings,
                ACTIVATION_METHODS[nextIndex]
            );

            system.run(() => openZoomMenu(player));
            return;
        }

        if (selection === 5) {
            settings.hud = !settings.hud;

            saveSettings(player, settings);
            updateZoomHud(player, settings);

            system.run(() => openZoomMenu(player));
            return;
        }

        if (selection === 6) return;

    }).catch((error) => {
        console.warn("[Zoom+] UI error: " + error);
    });
}

// ==========================================
// CUSTOM COMMAND
// ==========================================

system.beforeEvents.startup.subscribe((event) => {
    event.customCommandRegistry.registerCommand(
        {
            name: "faisalxd:zoom",
            description: "Open Zoom+ settings or toggle zoom",
            permissionLevel: CommandPermissionLevel.Any,
            cheatsRequired: false,
            optionalParameters: [
                {
                    type: CustomCommandParamType.String,
                    name: "action"
                }
            ]
        },
        (origin, args) => {
            const player = origin.sourceEntity;

            if (
                !player ||
                player.typeId !== "minecraft:player"
            ) {
                return;
            }

            const action =
                String(args?.[0] ?? "").toLowerCase();

            system.run(() => {
                if (action === "toggle") {
                    const settings = getSettings(player);

                    if (settings.activation === "Command Only") {
                        toggleZoom(player);
                    } else {
                        player.sendMessage(
                            "§b[Zoom+] §fSet Activation to §eCommand Only §fto use this toggle command."
                        );
                    }
                } else {
                    openZoomMenu(player);
                }
            });
        }
    );
});

// ==========================================
// PLAYER CLEANUP
// ==========================================

world.afterEvents.playerLeave.subscribe((event) => {
    playerSettings.delete(event.playerId);
    sneakTimes.delete(event.playerId);
    tripleSneakTimes.delete(event.playerId);
});

// ==========================================
// INITIALIZATION
// ==========================================

console.warn("[Zoom+] FAISAL_XD Zoom+ loaded!");

