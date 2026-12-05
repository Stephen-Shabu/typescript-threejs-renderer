import { ActionStateCapable, Ctor } from "../../../interfaces/ActionStateCapable"
import PlayerActionStateMachine from "../action/PlayerActionStateMachine"
import { PlayerContext } from "../PlayerContext"
import RAPIER from '../../../../core/PhysicsWorld';
import { Vector3 } from "three/src/math/Vector3.js";
import Singleton from "../../../../core/Singleton";
import { YieldInstructions, genRunner } from "../../../utility/UtilityFunctions";
import { RequestHitEffect } from "../../../messages/Messages";
import MessageBus from "../../../messages/MessageBus";

export class PlayerIdleActionState implements ActionStateCapable
{
    priority: number = 0;
    canBeInterupted: boolean = true;

    constructor(private actionFSM: PlayerActionStateMachine, private ctx: PlayerContext) { }

    enter(): void
    {
		this.ctx.MeleeWeapon.setHitBoxInteractivity(false);
    }

    update(dt: number): void
    {
        const input = Singleton.get().Input;
        let actionPressed: number = (input.MouseButtons.get('leftMouse')?.isDown ? 1 : 0);

        if (actionPressed)
        {
            this.actionFSM.changeState(PlayerLightAttackState);
        }
    }

    exit(): void {}

    canTransitionTo(ctor: Ctor): boolean
    {
        return true;
    }
}

export class PlayerLightAttackState implements ActionStateCapable
{
    priority: number = 10;
    canBeInterupted: boolean = false;
	private canStopHit: boolean = false;
	private isHitBoxActive: boolean = false;
    private timer: number = 0;
    private queuedNext: boolean = false;
    private DURATION: number = 0.0;
    private readonly COMBO_WINDOW_START = 0.3;
    private readonly COMBO_WINDOW_END = 0.6;
	private readonly HIT_STOP_DURATION = 0.15;
	private readonly ACTIVE_WINDOW_START = 0.5;

    constructor(private actionFSM: PlayerActionStateMachine, private ctx: PlayerContext)
	{
		this.DURATION = this.ctx.Animation?.Clips["Attack_Light_01"].duration!;
	}

    enter(): void
    {
        this.timer = 0;
        this.queuedNext = false;
		
		this.ctx.Animation?.playActionOnce("Attack_Light_01", {fadeOut: 0.25, fadeIn: 0.1, weight: 1, timeScale: 1})
		
		this.ctx.IsAttackPause = true;
    }

    update(dt: number): void
    {
		if(!this.canStopHit)
			this.timer += dt;
		
        const input = Singleton.get().Input;
        let actionPressed: number = (input.MouseButtons.get('leftMouse')?.isDown ? 1 : 0);
		
        const playerPosition = this.ctx.Rigidbody?.translation();
        const playerForward: Vector3 = new Vector3(0, 0, 1).applyQuaternion(this.ctx.Transform!.quaternion);

        if (this.timer >= this.COMBO_WINDOW_START &&
            this.timer <= this.COMBO_WINDOW_END && actionPressed)
        {
            this.queuedNext = true;
        }
		
		if(this.timer >= this.ACTIVE_WINDOW_START && !this.isHitBoxActive)
		{
			this.isHitBoxActive = true;
			
			const playerPosition = this.ctx.Rigidbody?.translation();
			const playerForward: Vector3 = new Vector3(0, 0, 1).applyQuaternion(this.ctx.Transform!.quaternion);
			
			if (playerPosition != undefined)
			{
				this.ctx.MeleeWeapon?.setHitBoxInteractivity(true);
				const attackVector = new Vector3(playerPosition.x, playerPosition.y, playerPosition.z).add(playerForward);
				attackVector.normalize();
				
				const hitDirection = playerForward.clone().normalize();
				
				this.ctx.MeleeWeapon.HitBox.onHitboxActivated = (hurtBox) => 
				{ 
					this.ctx.MeleeWeapon?.setHitBoxInteractivity(false);
					MessageBus.publish(new RequestHitEffect(this.ctx.MeleeWeapon.HitBox.Root.position.clone()));
					genRunner(this.applyHitStop());
				}; 
				
				if(this.ctx.MeleeWeapon)
				{
					this.ctx.MeleeWeapon.ColliderData.hitInfo = 
					{
						hitPoint: {x:0, y:0, z:0}, 
						hitNormal: {x:hitDirection.x, y:hitDirection.y, z:hitDirection.z}
					};
				}
			}
		}

        if (this.timer >= this.DURATION)
        {
            if (this.queuedNext)
            {
				console.log("try follow up")

                this.actionFSM.changeState(PlayerLightAttackRecovery);
            }
            else
            {
				this.actionFSM.forceIdle();
            }
        }
    }

    exit(): void
    {
		if(this.ctx.InputVector.length() == 0 && this.ctx.IsAttackPause)
		{
			this.ctx.Animation?.playAction("Idle", {fadeOut:.25, fadeIn: .25, weight: 1, timeScale: 1});	
		}
		
		this.ctx.MeleeWeapon?.setHitBoxInteractivity(false);
		this.ctx.IsAttackPause = false;
		this.isHitBoxActive = false;
		this.canStopHit = false;
    }
	
    canTransitionTo(ctor: Ctor): boolean
    {
        return ctor === PlayerIdleActionState || ctor === PlayerLightAttackRecovery;
    }
	
	private *applyHitStop()
	{
		this.ctx.Animation?.setHitStop(true);
		this.canStopHit = true;
		
		yield* YieldInstructions.waitForSeconds(this.HIT_STOP_DURATION);
		
		this.canStopHit = false;
		this.ctx.Animation?.setHitStop(false);
	}
}

export class PlayerLightAttackRecovery implements ActionStateCapable
{
	priority: number = 11;
    canBeInterupted: boolean = false;
	private timer: number = 0;
	private readonly DURATION = 0.1;
	
	constructor(private actionFSM: PlayerActionStateMachine, private ctx: PlayerContext){}
	
	enter(): void
    {
		this.timer = 0;
	}
	
	update(dt: number): void
    {
        this.timer += dt;
		
		if (this.timer >= this.DURATION)
        {
			this.actionFSM.changeState(PlayerLightAttackFollowUpState);
        }
	}
	
	canTransitionTo(ctor: Ctor): boolean
    {
        return ctor === PlayerLightAttackFollowUpState;
    }
	
	exit(): void {}
}

export class PlayerLightAttackFollowUpState implements ActionStateCapable
{
    priority: number = 12;
    canBeInterupted: boolean = false;
    private timer: number = 0;
    private queuedNext: boolean = false;
    private readonly DURATION = 0.6;
    private readonly COMBO_WINDOW_START = 0.3;
    private readonly COMBO_WINDO_END = 0.6;

    constructor(private actionFSM: PlayerActionStateMachine, private ctx: PlayerContext){}

    enter(): void
    {
		console.log("performed light attack follow");
        this.timer = 0;
        this.queuedNext = false;
		this.ctx.Animation?.playActionOnce("Attack_Light_01", {fadeOut: 0.25, fadeIn: 0.1, weight: 1, timeScale: 1});
		
        const playerPosition = this.ctx.Rigidbody?.translation();
        const playerForward: Vector3 = new Vector3(0, 0, 1).applyQuaternion(this.ctx.Transform!.quaternion);
		
		const hitDirection = playerForward.clone().normalize();
		this.ctx.Rigidbody?.setLinvel(hitDirection.clone().multiplyScalar(3), true);
		
		this.ctx.MeleeWeapon.setHitBoxInteractivity(true);
		
		this.ctx.MeleeWeapon.ColliderData.hitInfo = 
		{
			hitPoint: {x:0, y:0, z:0}, 
			hitNormal: {x:hitDirection.x, y:hitDirection.y, z:hitDirection.z}
		};
    }

    update(dt: number): void
    {
        this.timer += dt;
		
        const input = Singleton.get().Input;
        let actionPressed: number = (input.MouseButtons.get('leftMouse')?.isDown ? 1 : 0);
		
        const playerPosition = this.ctx.Rigidbody?.translation();
        const playerForward: Vector3 = new Vector3(0, 0, 1).applyQuaternion(this.ctx.Transform!.quaternion);

        if (this.timer >= this.COMBO_WINDOW_START &&
            this.timer <= this.COMBO_WINDO_END && actionPressed)
        {
            this.queuedNext = true;
        }

        if (this.timer >= this.DURATION)
        {
			this.actionFSM.forceIdle();
        }
    }

    exit(): void
    {
		this.ctx.MeleeWeapon?.setHitBoxInteractivity(false);
    }

    canTransitionTo(ctor: Ctor): boolean
    {
        return ctor === PlayerIdleActionState || ctor === PlayerLightAttackState;
    }
}