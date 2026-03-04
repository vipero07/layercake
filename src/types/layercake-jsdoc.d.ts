declare global {
	type LCGeoProperties = Record<string, any>;

	interface LCGeoFeature {
		type?: string;
		properties: LCGeoProperties;
		geometry?: any;
		id?: string | number;
		bbox?: number[];
	}

	interface LCGeoFeatureCollection {
		type: string;
		features: LCGeoFeature[];
		[key: string]: any;
	}

	type LCFileAsset = {
		title: string;
		contents: string;
	};

	type LCPathAsset = {
		path: string;
		data: string;
	};

	type LCUsedInGroup = {
		group: string;
		matches: string[];
	};

	type LCExampleRoutePayload = {
		main: LCFileAsset;
		dek: string;
		components: LCFileAsset[];
		modules: LCFileAsset[];
		componentModules: LCFileAsset[];
		componentComponents: LCFileAsset[];
		csvs: LCFileAsset[];
		jsons: LCFileAsset[];
	};

	type LCJsdocEntry = {
		name: string;
		type: string;
		defaultValue?: string;
		required?: boolean;
		description?: string;
	};

	type LCComponentRoutePayload = {
		main: {
			slug: string;
			contents: string;
		};
		dek: string;
		usedIn: LCUsedInGroup[];
		hasjsDoctable: boolean;
		jsdocParsed: LCJsdocEntry[];
		componentDescription: string;
		modules: Array<{
			slug: string;
			contents: string;
		}>;
	};

	type LCGuideSubsection = {
		slug: string;
		title: string;
	};

	type LCGuideSection = {
		html: string | null;
		metadata: Record<string, any>;
		subsections: LCGuideSubsection[];
		slug: string;
		file: string;
	};

	type LCAccessor = (d: any, i?: number) => any;
	type LCScaleGetterMap = Record<string, LCAccessor>;
	type LCExtentTuple = [any, any];
	type LCDomainInputLike = [number | null, number | null] | Array<string | number> | Function | undefined;
}

export {};
