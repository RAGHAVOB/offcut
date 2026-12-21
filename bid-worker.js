import {bid} from './solver.js'
self.onmessage=({data:{sheet,job}})=>postMessage(bid(sheet,job))
