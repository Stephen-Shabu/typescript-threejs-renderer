import { Router } from "../../core/Router";
import { Renderer } from "../../core/Renderer";
import Singleton from "../../core/Singleton";
import { Resources } from "../../core/Resources"; 
import MessageBus from "../messages/MessageBus";
import { RequestHitEffect } from "../messages/Messages";
import { Texture, MeshBasicMaterial, AdditiveBlending } from "three";
import { Vector3, Layers } from "three";
import { ParticleSystem,
    ConstantValue,
    IntervalValue,
    ConstantColor,
    PointEmitter,
    RenderMode, ParticleMeshStandardMaterial } from "three.quarks";
import { Vector4, Vector3 as QuarksVector3, SizeOverLife, ColorOverLife, PiecewiseBezier, Bezier, Gradient } from "quarks.core";

type PooledSystem = 
{
	isActive: boolean,
	system: ParticleSystem
}

export default class VfxSubsystem
{
	private hitVfxPool: Array<PooledSystem>;
	
	constructor(private renderContext:Renderer, private resourceModule: Resources)
	{
		this.hitVfxPool = this.createHitVfx(10);

		MessageBus.subscribe(RequestHitEffect, (msg: RequestHitEffect) => 
		{
			const emitterIdx = this.findIndex(this.hitVfxPool);
	
			if(emitterIdx > -1)
			{
				const activeSystem = this.hitVfxPool[emitterIdx];
				
				activeSystem.system.addEventListener("emitEnd", (event) => 
				{
					activeSystem.isActive = false;
				});
				
				activeSystem.system.emitter.position.copy(msg.hitLocation);
				activeSystem.system.restart();
				activeSystem.system.play();
			}
		});
	}
	
	private createHitVfx(count: number): Array<PooledSystem>
	{
		const router = Singleton.get().Router;
		const pool = [];
		let particleTxt = new Texture();
		particleTxt = this.resourceModule.getAsset("t_tunel_ring");
		const particleLayer = new Layers();
		particleLayer.set(1);
		
		for(let i = 0; i < count; i++)
		{
			const hit = new ParticleSystem({
			duration: 1,
			looping: false,
			prewarm: false,
			startLife: new ConstantValue(1),
			startSpeed: new ConstantValue(0),
			startSize: new ConstantValue(3),
			startColor: new ConstantColor(new Vector4(1, 1, 1, 1)),
			emissionOverTime: new ConstantValue(0),
			emissionBursts: 
				[
					{
						time: 0,
						count: new ConstantValue(1),
						cycle: 1,
						interval: 0.1,
						probability: 1
					}
				],
			shape: new PointEmitter(),
			material: new MeshBasicMaterial({
				map: particleTxt,
				transparent: true,
				blending: AdditiveBlending
			}),
			layers: particleLayer,
			renderOrder: 1000,
			renderMode: RenderMode.BillBoard,
			behaviors: [
				new SizeOverLife(new PiecewiseBezier()),
				new ColorOverLife(new Gradient([[new QuarksVector3(1, 1, 1), 0], [new QuarksVector3(1, 1, 0.5), 1]], [[1, 0], [.8, 0],[0, 1]]))
				]
		});
		
			const poolItem = {isActive: false, system: hit}
			pool.push(poolItem);
			
			if(router.ActiveGameState)
				router.ActiveGameState.GameScene.add(hit.emitter);
			this.renderContext.VfxRenderer.addSystem(hit);
			hit.pause();
		}
		
		return pool;
	}
	
	private findIndex(array: Array<PooledSystem>): number
	{
		let index = -1;
		
		for(let i = 0; i < array.length; i++)
		{
			if(!array[i].isActive)
			{
				array[i].isActive = true;
				index = array.indexOf(array[i]);
				break;
			}
		}
		
		return index;
	}
}