import {attack,advancePlayerAttack} from '../src/combat.js';

// Formula/drop tests isolate the player's clock from monster AI and world movement.
export function landAttack(state,kind,aim,emit=()=>{}){
 const accepted=attack(state,kind,aim,emit);
 if(accepted&&(kind==='light'||kind==='heavy')&&state.player.attackAnimation)
  advancePlayerAttack(state,state.player.attackAnimation.impact,emit);
 return accepted;
}
