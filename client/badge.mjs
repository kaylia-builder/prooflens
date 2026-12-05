import * as walletApi from './wallet.mjs';
import {initBadgeFlow} from './badge-flow.mjs';
initBadgeFlow({document,window,storage:localStorage,location,navigator,walletApi});
