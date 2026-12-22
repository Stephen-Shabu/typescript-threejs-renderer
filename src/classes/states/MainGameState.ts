import { GameState } from "../../core/GameState";
import { UtilityFunctions, YieldInstructions, genRunner } from "../utility/UtilityFunctions";
import { ActorDesc, ColliderData } from "../../core/Actor";
import Singleton from "../../core/Singleton";
import { HemisphereLight } from "three/src/lights/HemisphereLight";
import { DirectionalLight } from "three/src/lights/DirectionalLight";
import { PlaneGeometry } from "three/src/geometries/PlaneGeometry";
import { Group } from "three/src/objects/Group.js";
import { MeshStandardMaterial, MeshBasicMaterial, AdditiveBlending, CameraHelper, Matrix4, InstancedBufferAttribute} from "three";
import { Texture } from "three";
import { InstancedMesh, Mesh, BoxGeometry, CapsuleGeometry, BufferGeometry } from "three";
import RAPIER from '../../core/PhysicsWorld';
import { HitInfo } from '../../core/PhysicsWorld';
import { PhysicsActor } from "../actors/PhysicsActor";
import { DynamicActor } from "../actors/DynamicActor";
import { PlayerActor } from "../actors/PlayerActor";
import { MobActor } from "../actors/MobActor";
import { CollisionGroup, ColliderType } from "../../core/PhysicsWorld";
import { LightProbeGrid } from 'three/examples/jsm/lighting/LightProbeGrid.js';
import { LightProbeGridHelper } from 'three/examples/jsm/helpers/LightProbeGridHelper.js';
import { Box3, Color, Object3D, Vector2, Vector3 } from "three";
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils';
import MessageBus from "../messages/MessageBus";
import { MobDiedMessage } from "../messages/Messages";
import { MeshSurfaceSampler } from "three/examples/jsm/math/MeshSurfaceSampler.js";
import { GrassMaterial } from "../../materials/GrassMaterial";
import { foliageColors } from "../../materials/MaterialsConfig";
import { lightingParams, shadowParams, lightProbeParams } from "../../configs/LightingConfig";
import { applyFogOfWar } from "../../materials/FogOfWarApplier";
import { arenaParams } from "../../configs/EnvironmentConfig";
import VfxSubsystem from "../gameplay/VfxSubsystem";

export class MainGameState extends GameState
{
	private player: PlayerActor | undefined;
	private barbarian: MobActor | undefined;
	private sampler: MeshSurfaceSampler | undefined;
	
	private directionalLight: DirectionalLight = new DirectionalLight(lightingParams.direct.color, lightingParams.direct.intensity);
	private sunPosition: Vector3 = new Vector3();
	
    public initialise(): void
    {
        super.initialise();

        const physics = Singleton.get().PhysicsWorld;
		
		this.sunPosition.setFromSphericalCoords(1, Math.PI * .1, Math.PI *  0.25);

        this.resourceModule.loadbundle((loadedBundles) =>
        {
			const playerResource = this.resourceModule.getAsset("sm_lone_spartan");
			const playerClone = SkeletonUtils.clone(playerResource.scene) as Group;
			const mat = new MeshStandardMaterial();
			applyFogOfWar(mat);
			if(playerClone)
			{
				this.player = new PlayerActor(
				{
					skinnedRoot: playerClone,
					material: mat,
					visualOffset: new Vector3(0, -1, 0),
					colliderDesc: RAPIER.ColliderDesc.capsule(0.5, 0.5)
					.setCollisionGroups((CollisionGroup.PLAYER << 16 ) | CollisionGroup.WORLD | CollisionGroup.ENEMY),
					rigidbodyDesc: RAPIER.RigidBodyDesc.dynamic().setTranslation(0, 3, 0),
					colliderData: {colliderType: ColliderType.BODY }
				}, this.gameCamera, this.resourceModule );
			}
						
            this.player?.addToScene(this.gameScene);

			const unitData = this.resourceModule.getUnit("babarian_warior_03");
			const unitResource = this.resourceModule.getAsset(unitData.mesh);
			const unitClone = SkeletonUtils.clone(unitResource.scene) as Group;
			const unitMesh = UtilityFunctions.getMesh(unitClone);
			
			if(unitClone)
			{
				this.barbarian = new MobActor(
				{
					skinnedRoot: unitClone,
					material: new MeshStandardMaterial(),
					visualOffset: new Vector3(0, -1, 0),
					colliderDesc: RAPIER.ColliderDesc.capsule(0.5, 0.5)
						.setCollisionGroups((CollisionGroup.ENEMY << 16 ) | CollisionGroup.WORLD | CollisionGroup.PLAYER),
					rigidbodyDesc: RAPIER.RigidBodyDesc.dynamic().setTranslation(5, 5, 5),
					colliderData: {colliderType: ColliderType.BODY }
				},
				unitData,
				this.resourceModule
				);
			}
			
			this.barbarian?.addToScene(this.gameScene);

            if (physics.World)
            {
                let floorAlphaTexture = new Texture();
                floorAlphaTexture = this.resourceModule.getAsset("t_alpha_01_d");
				
                const groundMat = new MeshStandardMaterial({ color: 0x2E8B57, alphaMap: floorAlphaTexture, transparent: true });

                const floorDesc: ActorDesc = 
				{
					geometries: [new PlaneGeometry(arenaParams.floorColliderArea.w , arenaParams.floorColliderArea.d)],
					material: groundMat,
					colliderDesc: RAPIER.ColliderDesc.cuboid(arenaParams.floorColliderArea.w, arenaParams.floorColliderArea.h, arenaParams.floorColliderArea.d),
					colliderData: {colliderType: ColliderType.BODY }
				};
				
                const floorActor: PhysicsActor = new PhysicsActor(floorDesc);
				floorActor.setShadowSetting({canCast: false, canRecieve: true});
                floorActor.Root!.rotation.x = -Math.PI / 2;
                floorActor.addToScene(this.gameScene);
				this.sampler = new MeshSurfaceSampler(floorActor.Meshes[0]);
				this.sampler.setWeightAttribute("color").build();
            }
			
			const propResource = this.resourceModule.getAsset("sm_barbarian_warhammer_01");
			const propClone = SkeletonUtils.clone(propResource.scene) as Group;
			const propMesh = UtilityFunctions.getMesh(propClone);
			
			const prop = new Mesh(propMesh!.geometry, new MeshStandardMaterial({color:0xff6b6b}));
			prop.position.set(1, 1.5, 2);
			prop.castShadow = true;
			prop.receiveShadow = true;
			this.gameScene.add(prop);
			
			new VfxSubsystem(this.renderContext, this.resourceModule);

			this.generateEnvironmentTerrain();
			this.initBake();	
        }, "character-models", "utility-textures", "environment-models", "vfx-textures");
		
        const cubeColliderDesc = RAPIER.ColliderDesc.cuboid(0.5, 0.5, 0.5)
			.setCollisionGroups((CollisionGroup.ENEMY_HURTBOX << 16 ) | CollisionGroup.PLAYER_HITBOX)
			.setMass(1)
			.setRestitution(0.1)
			.setActiveCollisionTypes(RAPIER.ActiveCollisionTypes.ALL)
			.setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS);

		const cubeDesc: ActorDesc = 
		{
			geometries: [new BoxGeometry(1, 1, 1)],
			material: new MeshStandardMaterial({color:0xF54927}),
			colliderDesc: cubeColliderDesc,
			rigidbodyDesc: RAPIER.RigidBodyDesc.kinematicPositionBased()
				.setTranslation(0, 1, 5)
				.setCanSleep(false),
			colliderData: {colliderType: ColliderType.HURTBOX }
		};
		
		const cube: DynamicActor = new DynamicActor(cubeDesc);
		cube.setShadowSetting({canCast: true, canRecieve: true});
		cube.addToScene(this.gameScene);
		
		const hitCube: DynamicActor = new DynamicActor(
		{
			geometries: [new BoxGeometry(1, 1, 1)],
			material: new MeshStandardMaterial(),
			colliderDesc: RAPIER.ColliderDesc.cuboid(0.5, 0.5, 0.5)
				.setSensor(true)
				.setCollisionGroups((CollisionGroup.ENEMY_HITBOX << 16 ) | CollisionGroup.PLAYER_HURTBOX),
			rigidbodyDesc: RAPIER.RigidBodyDesc.kinematicPositionBased()
				.setTranslation(2, 1, 5),
			colliderData: 
			{ 
				colliderType: ColliderType.HITBOX, 
				hitInfo: 
					{
						hitPoint: {x:0, y:0, z:0}, 
						hitNormal: {x:2, y:0, z:-1}
					}  
			}
		});
		hitCube.setShadowSetting({canCast:true, canRecieve: true});
		hitCube.addToScene(this.gameScene);
		
		this.gameScene.add(physics.DebugMesh);
		
		this.directionalLight.position.copy(this.sunPosition).multiplyScalar(15);
		this.directionalLight.castShadow = true;
		this.directionalLight.shadow.mapSize.width = shadowParams.mapWidth;
		this.directionalLight.shadow.mapSize.height = shadowParams.mapHeight;
		this.directionalLight.shadow.camera.near = shadowParams.nearPlane;
		this.directionalLight.shadow.camera.far = shadowParams.farPlane;
		this.directionalLight.shadow.camera.left = shadowParams.leftBound;
		this.directionalLight.shadow.camera.right = shadowParams.rightBound;
		this.directionalLight.shadow.camera.top = shadowParams.topBound;
		this.directionalLight.shadow.camera.bottom = shadowParams.bottomBound;
		this.directionalLight.shadow.bias = shadowParams.bias;
		
		this.gameScene.add(this.directionalLight);
		this.gameScene.add(new CameraHelper(this.directionalLight.shadow.camera));
		
        console.log("Main Game State initialised");
		
		MessageBus.subscribe(MobDiedMessage, (msg: MobDiedMessage) => 
		{
			console.log("Mob Died");
		});
    }
	
	async initBake() : Promise<void>
	{
		await this.bake();
	}
	
	async bake(): Promise<void>
	{
		this.gameScene.background = new Color(lightingParams.ambient.hemiBase);
		const hemiLight = new HemisphereLight(lightingParams.ambient.hemiBase, lightingParams.ambient.hemiSecondary, lightingParams.ambient.intensity);
        hemiLight.position.copy(this.sunPosition).multiplyScalar(15);
        this.gameScene.add(hemiLight);
		
		const lightProbeGrid = new LightProbeGrid
		(lightProbeParams.width, 
		lightProbeParams.height, 
		lightProbeParams.depth, 
		lightProbeParams.wideProbeCount, 
		lightProbeParams.heightProbeCount, 
		lightProbeParams.depthProbeCount);
		
		this.gameScene.add(lightProbeGrid);
		lightProbeGrid.position.set(0, 1.2, 0);
		lightProbeGrid.scene = this.gameScene;
		
		lightProbeGrid.bake( this.renderContext.getGLRenderer(), this.gameScene, 
		{ 
			cubemapSize: lightProbeParams.cubemapSize, 
			near: lightProbeParams.nearPlane, 
			far: lightProbeParams.farPlane, 
			bounces: lightProbeParams.bounces
		});
		
		this.gameScene.remove(hemiLight);
		const helper = new LightProbeGridHelper(lightProbeGrid);
		this.gameScene.add(helper);
	}
	
	private generateEnvironmentTerrain(): void
	{
		const grassResource = this.resourceModule.getAsset("sm_common_tree_01");
		const grassDenseResource = this.resourceModule.getAsset("sm_common_grass_02");

		const grassClone = grassDenseResource.scene.clone() as Group;
		const grassMesh = UtilityFunctions.getMesh(grassClone);
		const grassInstance = new InstancedMesh(grassMesh!.geometry, GrassMaterial, 1000);

		const dummy = new Object3D();
		const position = new Vector3();
		const phases = new Float32Array(1000);
		const amplitudes = new Float32Array(1000);
		
		for (let i = 0; i < 1000; i++) 
		{
			this.sampler!.sample(position);
			dummy.position.set(position.x, 0, position.y);
			dummy.scale.set(3, 3, 3);
			dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
			dummy.updateMatrix();
			
			phases[i] = Math.random() * Math.PI * 2
			amplitudes[i] = 0.5 + Math.random() * 0.5
			
			grassInstance.setMatrixAt(i, dummy.matrix);
		}
		
		grassMesh!.geometry.setAttribute('phase', new InstancedBufferAttribute(phases, 1));
		grassMesh!.geometry.setAttribute('amplitude', new InstancedBufferAttribute(amplitudes, 1));
		grassInstance.castShadow = true;
		grassInstance.instanceMatrix.needsUpdate = true;
		
		this.gameScene.add(grassInstance);

		const treeResource = this.resourceModule.getAsset("sm_common_tree_01");
		
		for(let i = 0; i < 10; i++)
		{
			const clonedTree = treeResource.scene.clone() as Group;
			const meshes = UtilityFunctions.getMeshes(clonedTree);
			const mat = new MeshStandardMaterial();
			applyFogOfWar(mat);
			const treeDesc: ActorDesc = 
			{
				geometries: meshes.map(mesh => mesh.geometry),
				material: mat,
				colliderDesc: RAPIER.ColliderDesc.cylinder(2.5, 0.3),
			};
			
			const treeActor: PhysicsActor = new PhysicsActor(treeDesc);
			treeActor.setShadowSetting({canCast: true, canRecieve: true});
			treeActor.addToScene(this.gameScene);
			
			this.sampler!.sample(position);
			treeActor.Root!.position.x = position.x;
			treeActor.Root!.position.z = position.y;
			treeActor.Root!.scale.set(1, 1, 1);
			treeActor.Root!.rotation.set(0, Math.random() * Math.PI * 2, 0);
			treeActor.updatePositionAndRotation();
		}
	}
	
    public update(dt: number): void
    {
        if(this.player == undefined) return;

        const input = Singleton.get().Input;
		const inputVector = input.RightAxes.horizontal;
		
        let orbitDirection: number = inputVector * dt * 1.5;
        const characterPos = this.player.Root!.position.clone();
        this.player.update(dt);
		this.barbarian?.update(dt);
		
        this.gameCamera.updateOrbit(characterPos, orbitDirection, dt);
        this.gameCamera.View.lookAt(characterPos);

		GrassMaterial.uniforms.uTime.value += dt;
    }
}