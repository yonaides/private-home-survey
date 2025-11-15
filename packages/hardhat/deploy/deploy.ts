import { DeployFunction } from "hardhat-deploy/types";
import { HardhatRuntimeEnvironment } from "hardhat/types";

const func: DeployFunction = async function (hre: HardhatRuntimeEnvironment) {
  const { deployer } = await hre.getNamedAccounts();
  const { deploy } = hre.deployments;

  const deployedFHEHomeSurvey = await deploy("FHEHomeSurvey", {
    from: deployer,
    log: true,
  });

  console.log(`FHEHomeSurvey contract: `, deployedFHEHomeSurvey.address);
};
export default func;
func.id = "deploy_FHEHomeSurvey"; // id required to prevent reexecution
func.tags = ["FHEHomeSurvey"];
