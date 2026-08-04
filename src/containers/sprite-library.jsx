import bindAll from 'lodash.bindall';
import PropTypes from 'prop-types';
import React from 'react';
import {injectIntl, intlShape, defineMessages} from 'react-intl';
import VM from 'scratch-vm';

import spriteLibraryContent from '../lib/libraries/sprites.json';
import log from '../lib/log';
import randomizeSpritePosition from '../lib/randomize-sprite-position';
import spriteTags from '../lib/libraries/sprite-tags';

import LibraryComponent from '../components/library/library.jsx';

const messages = defineMessages({
    libraryTitle: {
        defaultMessage: 'Choose a Sprite',
        description: 'Heading for the sprite library',
        id: 'gui.spriteLibrary.chooseASprite'
    }
});

class SpriteLibrary extends React.PureComponent {
    constructor (props) {
        super(props);
        bindAll(this, [
            'handleItemSelect'
        ]);
    }
    handleItemSelect (item) {
        // Randomize position of library sprite
        randomizeSpritePosition(item);
        const spriteName = item && item.name ? item.name : 'unknown';
        const spriteData = JSON.stringify(item);
        const timeoutId = setTimeout(() => {
            log.error(
                `Adding sprite "${spriteName}" is still pending after 10 seconds. ` +
                'Check the Network tab for pending static/assets requests.'
            );
        }, 10000);

        log.info(`Adding sprite "${spriteName}" from the offline library`);
        this.props.vm.addSprite(spriteData)
            .then(() => {
                clearTimeout(timeoutId);
                log.info(`Added sprite "${spriteName}" from the offline library`);
                this.props.onActivateBlocksTab();
            })
            .catch(error => {
                clearTimeout(timeoutId);
                log.error(`Failed to add sprite "${spriteName}"`, error);
            });
    }
    render () {
        return (
            <LibraryComponent
                data={spriteLibraryContent}
                id="spriteLibrary"
                tags={spriteTags}
                title={this.props.intl.formatMessage(messages.libraryTitle)}
                onItemSelected={this.handleItemSelect}
                onRequestClose={this.props.onRequestClose}
            />
        );
    }
}

SpriteLibrary.propTypes = {
    intl: intlShape.isRequired,
    onActivateBlocksTab: PropTypes.func.isRequired,
    onRequestClose: PropTypes.func,
    vm: PropTypes.instanceOf(VM).isRequired
};

export default injectIntl(SpriteLibrary);
