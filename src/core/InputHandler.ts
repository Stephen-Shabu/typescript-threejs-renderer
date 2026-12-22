
interface KeyState {
    isDown: boolean,
    justPressed: boolean;
}

type Axes = 
{
	horizontal: number;
	vertical: number;
}

type InputDevice = 'keyboard' | 'mouse' | 'gamepad';

interface InputBinding
{
    device: InputDevice;
    code: string;
}

export class InputHandler
{
    get Keys(): Map<string, KeyState>
    {
        return this.keys;
    }

    get MouseButtons(): Map<string, KeyState>
    {
        return this.mouseButtons;
    }
	
	get GamepadButtons(): Map<string, KeyState>
    {
        return this.gamePadButtons;
    }

	get LeftAxes(): Axes
	{
		return this.leftAxes;
	}
	
	get RightAxes(): Axes
	{
		return this.rightAxes;
	}

    private keys: Map<string, KeyState> = new Map();
    private keyMap: Map<number, string> = new Map();
    private mouseButtons: Map<string, KeyState> = new Map();
    private mouseButtonMap: Map<number, string> = new Map();
	private gamePadButtons: Map<string, KeyState> = new Map();
    private gamePadButtonMap: Map<number, string> = new Map();
	
	private actionBindings = new Map<string, InputBinding[]>();
    private mouseDeltaX: number = 0;
    private mouseDeltaY: number = 0;
	private canPollGamepad: boolean = false;
	
	private leftAxes: Axes;
	private rightAxes: Axes;
	private leftXAxis: number = 0;
	private leftYAxis: number = 0;
	private rightXAxis: number = 0;
	private rightYAxis: number = 0;
	private rightStickModifier: number = 200;
	
	private gamepadIndex: number | null = null;
	
    constructor()
    {
        window.addEventListener('keydown', (event: KeyboardEvent) =>
        {
            this.setKeyFromKeyCode(event.keyCode, true);
        });

        window.addEventListener('keyup', (event) =>
        {
            this.setKeyFromKeyCode(event.keyCode, false);
        });

        window.addEventListener('mousedown', (event: MouseEvent) =>
        {
            this.setMouseFromButtonIndex(event.button, true);
        });

        window.addEventListener('mouseup', (event: MouseEvent) =>
        {
            this.setMouseFromButtonIndex(event.button, false);
        });

        window.addEventListener('mousemove', (event: MouseEvent) =>
        {
            this.mouseDeltaX += event.movementX;
            this.mouseDeltaY += event.movementY;
        });


        this.addKey(37, 'left');
        this.addKey(39, 'right');
        this.addKey(38, 'up');
        this.addKey(40, 'down');
        this.addKey(87, 'w');
        this.addKey(65, 'a');
        this.addKey(83, 's');
        this.addKey(68, 'd');
        this.addKey(32, 'space');

        this.addMouseButton(0, 'leftMouse');
        this.addMouseButton(1, 'middleMouse');
        this.addMouseButton(2, 'rightMouse');
		
		window.addEventListener('gamepadconnected', (event) => 
		{
			if(this.gamepadIndex === null && event.gamepad.mapping === "standard")
			{
				this.canPollGamepad = true;
				this.gamepadIndex = event.gamepad.index;
				this.addGamepadButton(0, "action");
				console.log("game pad", event.gamepad);
			}
		});
		
		window.addEventListener('gamepaddisconnected', (event) => 
		{
			console.log("game pad disconnected");
			this.canPollGamepad = false;
			this.gamepadIndex = null;
			this.gamePadButtons.clear();
			this.gamePadButtonMap.clear();
		});
		
		this.leftAxes = {horizontal: 0, vertical: 0};
		this.rightAxes = {horizontal: 0, vertical: 0};
		
		this.actionBindings = new Map<string, InputBinding[]>();

		this.actionBindings.set('action', [
		{ device: 'keyboard', code: 'space' },
		{ device: 'mouse', code: 'leftMouse' },
		{ device: 'gamepad', code: 'action' }
		]);
    }
	
	public getAction(action: string): KeyState | undefined
	{
		const bindings = this.actionBindings.get(action);

		if (!bindings)
			return undefined;

		for (const binding of bindings)
		{
			let state: KeyState | undefined;

			switch (binding.device)
			{
				case 'keyboard':
					state = this.keys.get(binding.code);
				break;

				case 'mouse':
					state = this.mouseButtons.get(binding.code);
				break;

				case 'gamepad':
					state = this.gamePadButtons.get(binding.code);
				break;
			}

		if (state?.isDown)
			return state;
		}

		return undefined;
	}

    update(dt: number): void
    {
        this.keys.forEach((value: KeyState, key: string) =>
        {
            if (value.justPressed) {
                value.justPressed = false;
            }
        });

        this.mouseButtons.forEach((value: KeyState, button: string) =>
        {
            if (value.justPressed) {
                value.justPressed = false;
            }
        });
		
		if(this.canPollGamepad)
		{
			const gamepad = navigator.getGamepads()[this.gamepadIndex!];

			if(gamepad)
			{
				this.setGamepadButtonIndex(0, gamepad.buttons[0].pressed);
				const leftHorz = (gamepad.axes[0] > .2 ? gamepad.axes[0] : 0) + (gamepad.axes[0] < -.2 ? gamepad.axes[0] : 0);
				const leftVert = (gamepad.axes[1] > .2 ? gamepad.axes[1] : 0) + (gamepad.axes[1] < -.2 ? gamepad.axes[1] : 0);
				
				const rightHorz = (gamepad.axes[2] > .2 ? gamepad.axes[2] : 0) + (gamepad.axes[2] < -.2 ? gamepad.axes[2] : 0);
				const rightVert = (gamepad.axes[3] > .2 ? gamepad.axes[3] : 0) + (gamepad.axes[3] < -.2 ? gamepad.axes[3] : 0);
				
				this.leftXAxis = -leftHorz;
				this.leftYAxis = -leftVert;
				this.rightXAxis = rightHorz;
				this.rightYAxis = rightVert;
			}
		}

		this.leftAxes = 
		{
			horizontal: (this.Keys.get('a')?.isDown ? 1 : 0) + (this.Keys.get('d')?.isDown ? -1 : 0) + (this.leftXAxis),
			vertical: (this.Keys.get('w')?.isDown ? 1 : 0) + (this.Keys.get('s')?.isDown ? -1 : 0) + (this.leftYAxis)
		}
		
		this.rightAxes = 
		{
			horizontal: (this.applyResponseCurve(this.rightXAxis) * this.rightStickModifier) + this.consumeMouseInput(),
			vertical: (this.applyResponseCurve(this.rightYAxis) * this.rightStickModifier) + this.consumeMouseYInput()
		}
    }

    private consumeMouseInput(): number
    {
        const dx = this.mouseDeltaX;

        this.mouseDeltaX = 0;

        return dx;
    }
	
	private consumeMouseYInput(): number
    {
        const dy = this.mouseDeltaY;

        this.mouseDeltaY = 0;

        return dy;
    }

    private addKey(code: number, keyName: string): void
    {
        const state: KeyState = { isDown: false, justPressed:false };

        this.keys.set(keyName, state);
;
        this.keyMap.set(code, keyName);
    }

    private addMouseButton(buttonIndex: number, buttonName: string): void
    {
        const state: KeyState = { isDown: false, justPressed: false };

        this.mouseButtons.set(buttonName, state);

        this.mouseButtonMap.set(buttonIndex, buttonName);
    }
	
	private addGamepadButton(buttonIndex: number, buttonName: string)
	{
		const state: KeyState = { isDown: false, justPressed: false };

        this.gamePadButtons.set(buttonName, state);

        this.gamePadButtonMap.set(buttonIndex, buttonName);
	}

    private setKeyFromKeyCode(code: number, isPressed: boolean): void
    {
        const keyName = this.keyMap.get(code);

        if (!keyName) {
            return;
        }

		this.setState(keyName, isPressed, this.keys);
    }

    private setMouseFromButtonIndex(buttonIdx: number, isPressed: boolean): void
    {
        const buttonName = this.mouseButtonMap.get(buttonIdx);

        if (!buttonName) {
            return;
        }

		this.setState(buttonName, isPressed, this.mouseButtons);
    }
	
	private setGamepadButtonIndex(buttonIdx: number, isPressed: boolean): void
    {
        const name = this.gamePadButtonMap.get(buttonIdx);

        if (!name) {
            return;
        }

        this.setState(name, isPressed, this.gamePadButtons);
    }

	private setState(name: string, isPressed: boolean, mapping: Map<string, KeyState>)
	{
		var state = mapping.get(name);

        if (state == undefined) return;

        state.justPressed = isPressed && !state.isDown;
        state.isDown = isPressed;
	}
	
	private applyResponseCurve(input: number, exponent: number = 2): number
	{
		return Math.sign(input) * Math.pow(Math.abs(input), exponent)
	}
}