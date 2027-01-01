{
	description = "Dev shell for the proofdesk monorepo";

	inputs = {
		nixpkgs.url = "github:NixOS/nixpkgs/nixos-26.05";
	};

	outputs =
		inputs:
		let
			eachSystem = inputs.nixpkgs.lib.genAttrs [
				"x86_64-linux"
				"aarch64-darwin"
				"x86_64-darwin"
			];
		in
		{
			devShells = eachSystem (
				system:
				let
					pkgs = import inputs.nixpkgs { inherit system; };
				in
				{
					default = pkgs.mkShell {
						packages = [
							pkgs.nodejs_22
							pkgs.pnpm_11
						];
					};
				}
			);
		};
}
