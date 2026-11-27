export let lightingParams = 
{
	direct: {color: 0xffffff, intensity: 1},
	ambient: {hemiBase: 0x87CEEB, hemiSecondary: 0xFFBF00, intensity: 4}
};

export const shadowParams = 
{
	mapWidth: 2048,
	mapHeight: 2048,
	nearPlane: 1,
	farPlane: 40,
	leftBound: -40,
	rightBound: 40,
	topBound: 20,
	bottomBound: -20,
	bias: -0.001
};

export const lightProbeParams = 
{
	width: 45,
	height: 8,
	depth: 45,
	wideProbeCount: 10,
	heightProbeCount: 8,
	depthProbeCount: 10,
	bounces: 2,
	cubemapSize: 32,
	nearPlane: 0.05,
	farPlane: 20
};