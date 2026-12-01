import { AnimationMixer } from "three/src/animation/AnimationMixer";
import { AnimationAction } from "three/src/animation/AnimationAction";
import { AnimationClip } from "three/src/animation/AnimationClip";
import { AnimationActionLoopStyles, LoopOnce } from 'three';

export type AnimationState = 
{
	action: AnimationAction;
}

export type ActionArgs = 
{
	fadeIn: number;
	fadeOut: number;
	weight: number;
	timeScale: number;
}

export class Animation
{
	get Clips() { return this.actions; }
	
	private mixer: AnimationMixer;
	private actions: Record<string, AnimationClip> = {};
	private currentAction: AnimationAction;
	
	constructor(mixer: AnimationMixer, map: Record<string, AnimationClip>)
	{
		this.actions = map;
		this.mixer = mixer;
		this.currentAction = this.mixer.clipAction(this.actions["Idle"]);
	}
	
	public playAction(name: string,  args: ActionArgs): void
	{
		const previousAction = this.currentAction;
		previousAction.fadeOut(args.fadeOut);
		
		this.currentAction = this.mixer.clipAction(this.actions[name]);
		
		this.currentAction.reset()
		.setEffectiveTimeScale(args.timeScale)
		.setEffectiveWeight(args.weight)
		.fadeIn(args.fadeIn)
		.play();
	}
	
	public playActionOnce(name: string, args: ActionArgs): void
	{
		const previousAction = this.currentAction;
		previousAction.fadeOut(args.fadeOut);
		
		this.currentAction = this.mixer.clipAction(this.actions[name]);
		
		this.currentAction.reset()
			.setEffectiveTimeScale(args.timeScale)
			.setEffectiveWeight(args.weight)
			.fadeIn(args.fadeIn)
			.setLoop(LoopOnce, 1)
			.play();
	}
	
	public playActionOnceClamped(name: string): void
	{
		const previousAction = this.currentAction;
		previousAction.fadeOut(0.25);
		
		this.currentAction = this.mixer.clipAction(this.actions[name]);
		this.currentAction.clampWhenFinished = true;
		this.currentAction.setLoop(LoopOnce, 1);
		this.currentAction.reset().play();
	}
	
	public setHitStop(canStop: boolean): void
	{
		const scale = canStop ? 0 : 1;
		this.currentAction.setEffectiveTimeScale(scale);
	}
	
	public update(dt: number)
	{
		this.mixer.update(dt);
	}
}