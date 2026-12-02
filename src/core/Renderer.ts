import * as THREE from 'three';
import { BatchedRenderer } from "three.quarks";

export class Renderer
{	
	static get DeltaTime(): number
	{
		return Renderer.DELTA_TIME;
	}
	
    getCanvas(): HTMLCanvasElement
    {
        return this.webGlContext.domElement;
    }
	
	getGLRenderer(): THREE.WebGLRenderer
    {
        return this.webGlContext;
    }
	
	get VfxRenderer(): BatchedRenderer
	{
		return this.vfxBatchRenderer;
	}

	private static DELTA_TIME: number = 0;
    private activeScene: THREE.Scene = new THREE.Scene();
    private activeCamera: THREE.PerspectiveCamera = new THREE.PerspectiveCamera();
    private webGlContext: THREE.WebGLRenderer;
    private hasRenderStarted: boolean = false;
    private elapsedTime: number = 0;
	private vfxBatchRenderer: BatchedRenderer;

    constructor()
    {
        this.webGlContext = new THREE.WebGLRenderer({ antialias: true });
        this.webGlContext.shadowMap.enabled = true;
		this.webGlContext.shadowMap.type = THREE.PCFShadowMap;
        this.webGlContext.setSize(window.innerWidth, window.innerHeight);
        document.body.appendChild(this.webGlContext.domElement);

        this.webGlContext.domElement.addEventListener("click", () => {
            this.webGlContext.domElement.requestPointerLock();
        });
		
		this.vfxBatchRenderer = new BatchedRenderer();
    }

    public updateScene(scene: THREE.Scene, camera: THREE.PerspectiveCamera): void
    {
        this.activeScene = scene;
		this.activeScene.add(this.vfxBatchRenderer);
        this.activeCamera = camera;
    }

    public drawScene(updateGameState: (deltaTime: number) => void): void
    {
        if(this.hasRenderStarted) return;

        let prevTime: number = 0;

        const updateFrame = () =>
        {
            const time = performance.now();
            let deltaTime = (time - prevTime) / 1000;
            this.elapsedTime += deltaTime;
			Renderer.DELTA_TIME = deltaTime;
            updateGameState(deltaTime);

            prevTime = time;
			
			this.vfxBatchRenderer.update(deltaTime);
            this.webGlContext?.render(this.activeScene, this.activeCamera);
        }

        window.addEventListener('resize', this.resizeWindow.bind(this), false);
        this.webGlContext.setAnimationLoop(updateFrame);
        this.hasRenderStarted = true;
    }

    public resizeWindow(): void
    {
        this.activeCamera.aspect = window.innerWidth / window.innerHeight;
        this.activeCamera.updateProjectionMatrix();
        this.webGlContext.setSize(window.innerWidth, window.innerHeight);
    }
}