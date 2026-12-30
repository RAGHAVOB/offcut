import {registerWorkshop} from '../../../workshop-actions.js'
export const registerActions=actions=>registerWorkshop(actions,new URL('../',import.meta.url),true)
