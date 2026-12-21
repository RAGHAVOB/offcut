import {registerPublic} from '../site-actions.js'
import {example} from '../solver.js'
export const registerActions = actions => registerPublic(actions,()=>example(),true)
