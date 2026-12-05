import { Vector3 } from "three";

export class GenericMessage
{
    public message: string = "";
    public timeStamp: number = 0;

    constructor(message: string, timeStamp: number)
    {
        this.message = message;
        this.timeStamp = timeStamp;
    }
}

export class PlayerDiedMessage{}
export class MobDiedMessage{}

export class RequestHitEffect
{
	public hitLocation: Vector3;
	
	constructor(hit: Vector3)
	{
		this.hitLocation = hit;
	}
}