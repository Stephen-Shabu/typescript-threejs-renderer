import StateCapable from "../../../interfaces/StateCapable";
import BaseStateMachine from "../../../../core/StateMachine/BaseStateMachine";
import { PlayerContext } from "../PlayerContext";
import { Vector3 } from "three/src/math/Vector3.js";
import Singleton from "../../../../core/Singleton";

export class PlayerMoveState implements StateCapable
{
    constructor(private moveFSM: BaseStateMachine, private ctx: PlayerContext) {}

    enter(): void
    {
		this.ctx.IsMoving = true;
		this.ctx.Animation?.playAction("Run", {fadeOut:0.25, fadeIn: 0.25, weight: 1, timeScale: 5/2.5});
    }

    update(dt: number): void
    {
        const input = Singleton.get().Input;
		const inputVector = input.LeftAxes;
		
		if (inputVector.horizontal == 0 && inputVector.vertical == 0 || this.ctx?.IsAttackPause) 
		{
			this.ctx.InputVector.x = inputVector.horizontal;
            this.ctx.InputVector.y = inputVector.vertical;

            this.moveFSM.changeState(PlayerIdleState);
        }

        const cameraForward: Vector3 = new Vector3(0, 0, -1).applyQuaternion(this.ctx.Camera.View.quaternion);
        const cameraRight = new Vector3().crossVectors(cameraForward, this.ctx.Camera.View.up).negate();
        cameraForward.y = 0;

		let movementDirection: Vector3 = new Vector3().addVectors(cameraForward.multiplyScalar(inputVector.vertical), cameraRight.multiplyScalar(inputVector.horizontal));
        
		movementDirection.normalize();
        this.ctx.Heading = movementDirection;

        this.ctx.Movement.move(movementDirection, dt);
        this.ctx.Movement.look(dt);
    }

    exit(): void {}
}

export class PlayerIdleState implements StateCapable
{
    private readonly zeroVector: Vector3 = new Vector3(0, 0, 0);

    constructor(private moveFSM: BaseStateMachine, private ctx: PlayerContext){}

    enter(): void
    {
		this.ctx.IsMoving = false;
		if(!this.ctx?.IsAttackPause)
			this.ctx.Animation?.playAction("Idle", {fadeOut:0.25, fadeIn: 0.25, weight: 1, timeScale: 1});
    }

    update(dt: number): void
    {
        const input = Singleton.get().Input;
		const inputVector = input.LeftAxes;
		
		if (inputVector.horizontal != 0 && !this.ctx.IsAttackPause || inputVector.vertical != 0 && !this.ctx.IsAttackPause)
        {
            this.moveFSM.changeState(PlayerMoveState);
        }

		this.ctx.InputVector.x = inputVector.horizontal;
		this.ctx.InputVector.y = inputVector.vertical;

        this.ctx.Movement.move(this.zeroVector, dt);
        this.ctx.Movement.look(dt);
    }

    exit(): void {}
}