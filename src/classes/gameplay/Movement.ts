import { Vector3 } from "three/src/math/Vector3.js";
import { MathUtilsExtended } from "../utility/MathUtilsExtended";
import RAPIER from "../../core/PhysicsWorld";
import { Group } from 'three';
import { Quaternion, MathUtils } from 'three';

export class Movement
{
	private topSpeed: number = 5;
    private accelerationSpeed: number = 100;
    private deAccelerationSpeed: number = 200;
    private currentSpeed: number = 0;
    private rotationSpeed: number = 12;
    private currentMoveVector: Vector3 = new Vector3();
	private minLookSpeed: number = 0.1;
	private hasInput: boolean = false;
	
	private yawAxis: Vector3 = new Vector3(0, 1, 0);
	private fwdAxis: Vector3 = new Vector3(1, 0, 0);
	private leanAxis: Vector3 = new Vector3(0, 0, 1);
	private yawRot: Quaternion = new Quaternion();
	private fwdRot: Quaternion = new Quaternion();
	private leanRot: Quaternion = new Quaternion();
	private currentFwdLean: number = 0;
	private currentInwardLean: number = 0;
	private maxForwardLean: number = MathUtils.degToRad(12);
	private maxInwardLean: number = MathUtils.degToRad(15);
	private leanSharpness: number = 8;
	private inwardLeanGain: number = 0.15;
	private yawAngle: number = 0;
	private turnSide = 0;
	
	private knockbackDrag: number = 5;
	private locomotionVel = new Vector3();
	private knockbackVel = new Vector3();
	
    constructor(private actorRigidbody: RAPIER.RigidBody | undefined, private actorRootObject: Group | undefined) 
	{
		this.actorRigidbody?.lockRotations(true, true);
	}

    public move(direction: Vector3, dt:number): void
    {
		const canAccelerate = direction.lengthSq() > 0.25;
		this.hasInput = canAccelerate;
		if (canAccelerate) this.currentMoveVector.copy(direction);

		if (canAccelerate && this.locomotionVel.dot(direction) < 0) {
			this.currentSpeed *= 0.25;
		}

		const speed = this.calculateSpeed(canAccelerate, dt);
		const target = this.currentMoveVector.clone().multiplyScalar(speed);
		this.locomotionVel.lerp(target, Math.min(dt * this.topSpeed, 1));

		this.knockbackVel.multiplyScalar(Math.exp(-this.knockbackDrag * dt));
		if (this.knockbackVel.lengthSq() < 1e-4) this.knockbackVel.set(0, 0, 0);

		const finalVel = this.locomotionVel.clone().add(this.knockbackVel);
		finalVel.y = this.actorRigidbody!.linvel().y;
		this.actorRigidbody?.setLinvel(finalVel, true);
    }

    public look(dt: number): void
    {
		const linvel = this.locomotionVel;
		const flatVelocity = new Vector3(linvel.x, 0, linvel.z);

		const heading = this.hasInput ? this.currentMoveVector : flatVelocity;
		const hasHeading = heading.lengthSq() >= this.minLookSpeed * this.minLookSpeed;

		let angle = this.yawAngle;
		let turnRate = 0;

		if (hasHeading) 
		{
			const targetAngle = MathUtilsExtended.getAngleFromDirection(flatVelocity);
			let delta = MathUtilsExtended.piToRange(targetAngle - this.yawAngle);

			if (Math.abs(delta) > Math.PI * 0.9) {
				if (this.turnSide === 0) this.turnSide = delta >= 0 ? 1 : -1;
				delta = this.turnSide * Math.abs(delta);
			} else {
				this.turnSide = 0;
			}

			const step = delta * Math.min(this.rotationSpeed * dt, 1);
			angle = this.yawAngle + step;
			turnRate = step / dt;
		}

		this.yawAngle = angle;
		const speedRatio = Math.min(flatVelocity.length() / this.topSpeed, 1);
		const targetFwd = speedRatio * this.maxForwardLean;
		const targetInward = MathUtils.clamp(
			turnRate * speedRatio * this.inwardLeanGain,
			-this.maxInwardLean, this.maxInwardLean);
		
		this.currentFwdLean = MathUtils.damp(this.currentFwdLean, targetFwd, this.leanSharpness, dt);
		this.currentInwardLean = MathUtils.damp(this.currentInwardLean, -targetInward, this.leanSharpness, dt);

		this.yawRot.setFromAxisAngle(this.yawAxis, angle);
		this.fwdRot.setFromAxisAngle(this.fwdAxis, this.currentFwdLean);
		this.leanRot.setFromAxisAngle(this.leanAxis, this.currentInwardLean);
		
		const combined = this.yawRot.multiply(this.fwdRot).multiply(this.leanRot);
		
        this.actorRigidbody?.setRotation(combined, true);
    }
	
	public applyKnockback(impulse: Vector3): void
	{
		this.knockbackVel.x += impulse.x;
		this.knockbackVel.z += impulse.z;
	}

    private calculateSpeed(canAccelerate: boolean, dt: number): number
    {
        this.currentSpeed += canAccelerate ? this.accelerationSpeed * dt : -(this.deAccelerationSpeed * dt);

        if (this.currentSpeed > this.topSpeed) {
            this.currentSpeed = this.topSpeed;
        }
        else if (this.currentSpeed < 0) {
            this.currentSpeed = 0;
        }

        return this.currentSpeed;
    }
	
	
}