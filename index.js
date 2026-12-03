'use strict';

module.exports = function antiCC(mod) {
    let location = null;      // last C_PLAYER_LOCATION, used as the template for the packets sent below
    let locationTime = 0;
    // Where you really are. Walking is not the only thing that moves you: skills, dashes,
    // teleports and loading screens do too, so all of them update this.
    let position = null;
    let sending = false;

    function setPosition(loc, w, dest) {
        if (!loc) return;
        position = { loc, dest: dest || loc, w };
    }

    const isMe = (gameId) => mod.game.me.is(gameId);

    mod.command.add('cc', () => {
        mod.settings.enabled = !mod.settings.enabled;
        mod.command.message(`Anti-CC: ${mod.settings.enabled ? "<font color='#00ff00'>ON</font>" : "<font color='#ff0000'>OFF</font>"}`);
    });

    const onChangeZone = () => {
        if (!mod.game.me.inOpenWorld) {
            mod.command.message(`Anti-CC: ${mod.settings.enabled ? "<font color='#00ff00'>ON</font>" : "<font color='#ff0000'>OFF</font>"}`);
        }
    };
    mod.game.me.on('change_zone', onChangeZone);

    // fake: null, so moves sent by other mods (teleports, jaunt) count too.
    const SEEN = { order: Infinity, filter: { fake: null } };

    mod.hook('C_PLAYER_LOCATION', 5, SEEN, event => {
        if (sending) return;
        location = event;
        locationTime = Date.now();
        setPosition(event.loc, event.w, event.dest);
    });

    for (const name of ['C_START_SKILL', 'C_START_TARGETED_SKILL', 'C_START_COMBO_INSTANT_SKILL',
        'C_START_INSTANCE_SKILL', 'C_PRESS_SKILL', 'C_NOTIFY_LOCATION_IN_ACTION', 'C_NOTIFY_LOCATION_IN_DASH']) {
        mod.tryHook(name, '*', SEEN, event => { setPosition(event.loc, event.w); });
    }

    for (const name of ['S_ACTION_END', 'S_INSTANT_MOVE', 'S_INSTANT_DASH', 'S_SPAWN_ME']) {
        mod.tryHook(name, '*', SEEN, event => {
            if (isMe(event.gameId)) setPosition(event.loc, event.w);
        });
    }

    // A loading screen puts you somewhere else; S_SPAWN_ME gives the new position.
    mod.hook('S_LOAD_TOPO', 'raw', () => { position = null; });

    mod.hook('S_EACH_SKILL_RESULT', mod.majorPatchVersion >= 110 ? 15 : 14, { order: -Infinity }, event => {
        if (!mod.settings.enabled) return;
        if (!mod.game.me.is(event.target)) return;
        if (!event.reaction.enable) return;

        if (location && position) {
            const elapsed = Date.now() - locationTime;
            const base = {
                ...location,
                loc: position.loc,
                dest: position.dest,
                w: position.w !== undefined ? position.w : location.w,
            };
            sending = true;
            try {
                mod.send('C_PLAYER_LOCATION', 5, {
                    ...base,
                    type: 2,
                    time: location.time + elapsed - 50
                });
                mod.send('C_PLAYER_LOCATION', 5, {
                    ...base,
                    type: 7,
                    time: location.time + elapsed + 50
                });
            } finally {
                sending = false;
            }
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
        mod.game.me.removeListener('change_zone', onChangeZone);
        mod.command.remove('cc');
    };
};
