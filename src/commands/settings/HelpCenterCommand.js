import SubCommand from '../SubCommand.js';
import ErrorEmbed from '../../formatting/embeds/ErrorEmbed.js';
import {inlineCode} from 'discord.js';
import {isIP} from 'net';
import GuildSettings from '../../settings/GuildSettings.js';
import Zendesk from '../../apis/Zendesk.js';
import EmbedWrapper from '../../formatting/embeds/EmbedWrapper.js';
import colors from '../../util/colors.js';
import commandManager from '../CommandManager.js';

export default class HelpCenterCommand extends SubCommand {

    buildOptions(builder) {
        builder.addStringOption(option => option
            .setName('domain')
            .setDescription('Help center domain (e.g. \'aternos.zendesk.com\' or \'support.aternos.org\').')
            .setRequired(false)
        );
        return super.buildOptions(builder);
    }

    async execute(interaction) {
        const option = interaction.options.getString('domain');
        const guildSettings = await GuildSettings.get(interaction.guildId);

        if (!option) {
            guildSettings.helpcenter = null;
            await guildSettings.save();
            await commandManager.updateCommandsForGuild(interaction.guild);
            return await interaction.reply(new EmbedWrapper()
                .setDescription('Disabled help center')
                .setColor(colors.RED)
                .toMessage()
            );
        }
        const host = this.findHost(option);
        if (!host) {
            return await interaction.reply(ErrorEmbed.message('Invalid domain!'));
        }

        const zendesk = new Zendesk(host);
        if (!await this.isHelpCenter(zendesk)) {
            return await interaction.reply(ErrorEmbed.message(`${inlineCode(host)} is not a help center with a Zendesk compatible API.`));
        }

        guildSettings.helpcenter = host;
        await guildSettings.save();
        await commandManager.updateCommandsForGuild(interaction.guild);
        await interaction.reply(new EmbedWrapper()
            .setDescription(`Set help center to ${zendesk.url}`)
            .setColor(colors.GREEN)
            .toMessage()
        );
    }

    /**
     * find the host of the help center (a name without a dot is a zendesk.com subdomain)
     * @param {string} input
     * @returns {?string}
     */
    findHost(input) {
        const match = input.trim().match(/^(?:https?:\/\/)?([A-Z0-9-.]+)(?:[/?#].*)?$/i);
        if (!match) {
            return null;
        }

        const host = match[1].toLowerCase().replace(/\.$/, '');
        if (!host || host.startsWith('.') || host.includes('..') || isIP(host)) {
            return null;
        }

        return host.includes('.') ? host : `${host}.zendesk.com`;
    }

    /**
     * check that the article search of a help center works
     * @param {Zendesk} zendesk
     * @returns {Promise<boolean>}
     */
    async isHelpCenter(zendesk) {
        try {
            const data = await zendesk.searchArticles('help');
            return Array.isArray(data?.results);
        }
        catch {
            return false;
        }
    }

    getDescription() {
        return 'Configure the help center used for the article command';
    }

    getName() {
        return 'help-center';
    }
}
