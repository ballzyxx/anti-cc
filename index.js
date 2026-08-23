'use strict';

module.exports = function antiCC(mod) {
    let location = null;
    let locationTime = 0;

    mod.command.add('cc', () => {
        mod.settings.enabled = !mod.settings.enabled;
        mod.command.message(`Anti-CC: ${mod.settings.enabled ? "<font color='#00ff00'>ON</font>" : "<font color='#ff0000'>OFF</font>"}`);
    });

    mod.game.me.on('change_zone', () => {
        if (!mod.game.me.inOpenWorld) {
            mod.command.message(`Anti-CC: ${mod.settings.enabled ? "<font color='#00ff00'>ON</font>" : "<font color='#ff0000'>OFF</font>"}`);
        }
    });

    mod.hook('C_PLAYER_LOCATION', 5, { order: Infinity }, event => {
        location = event;
        locationTime = Date.now();
    });

    mod.hook('S_EACH_SKILL_RESULT', mod.majorPatchVersion >= 110 ? 15 : 14, { order: -Infinity }, event => {
        if (!mod.settings.enabled) return;
        if (!mod.game.me.is(event.target)) return;
        if (!event.reaction.enable) return;

        if (location) {
            const elapsed = Date.now() - locationTime;
            mod.send('C_PLAYER_LOCATION', 5, {
                ...location,
                type: 2,
                time: location.time + elapsed - 50
            });
            mod.send('C_PLAYER_LOCATION', 5, {
                ...location,
                type: 7,
                time: location.time + elapsed + 50
            });
        }

        Object.assign(event.reaction, {
            enable:    false,
            push:      false,
            air:       false,
            airChain:  false,
            stun:      false,
            knockdown: false,
            knockback: false,
        });

        return true;
    });

    this.destructor = () => {
        mod.command.remove('cc');
    };
};
