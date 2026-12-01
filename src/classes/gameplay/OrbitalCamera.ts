import { PerspectiveCamera } from "three/src/cameras/PerspectiveCamera";
import { Vector3 } from "three/src/math/Vector3.js";
import { MathUtilsExtended } from "../utility/MathUtilsExtended";
import { cameraPosition, clipPlane  } from "../../configs/CameraConfig"

export class OrbitalCamera
{
    get View(): PerspectiveCamera
    {
        return this.activeCamera;
    }

    private activeCamera: PerspectiveCamera = new PerspectiveCamera();
    private currentAngle: number = 0;

    constructor()
    {
        this.activeCamera.fov = clipPlane.fov;
        this.activeCamera.aspect = window.innerWidth / window.innerHeight;
        this.activeCamera.near = clipPlane.near;
        this.activeCamera.far = clipPlane.far;
        this.activeCamera.updateProjectionMatrix();
        this.activeCamera.position.y = 10;
        this.activeCamera.position.z = 100;
    }

    public updateOrbit(target: Vector3 | undefined, orbitDirection: number, dt: number): void
    {
        if (target == undefined) return;

        this.currentAngle += (1 * orbitDirection * dt);
        this.currentAngle = (this.currentAngle % MathUtilsExtended.RAD_CIRCLE + MathUtilsExtended.RAD_CIRCLE) % MathUtilsExtended.RAD_CIRCLE;

        let x = target.x + Math.cos(this.currentAngle) * cameraPosition.radius;
        let z = target.z + Math.sin(this.currentAngle) * cameraPosition.radius;
        let direction: Vector3 = new Vector3();
        direction.x = target.x - this.activeCamera.position.x;
        direction.z = target.z - this.activeCamera.position.z;

        this.activeCamera.position.x = x;
        this.activeCamera.position.z = z;
        this.activeCamera.position.y = cameraPosition.height;
    }
}