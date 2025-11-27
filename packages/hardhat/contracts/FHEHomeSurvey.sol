// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {FHE, euint32, externalEuint32} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaEthereumConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

/**
 * @title FHEHomeSurvey
 * @dev A privacy-focused survey contract using Fully Homomorphic Encryption (FHE).
 *      Participants may submit encrypted answers exactly once.
 *      Survey answers must be encoded as uint32 before encryption on the client.
 */
contract FHEHomeSurvey is ZamaEthereumConfig {
    /// @notice Stores encrypted survey data for each participant.
    mapping(address => euint32) private encryptedAnswers;

    /// @notice Tracks whether a wallet has already filled the survey.
    mapping(address => bool) private hasParticipated;

    /**
     * @notice Submit an encrypted set of answers to the home-buying survey.
     * @param payload The encrypted uint32 representing the user's answers.
     * @param proof Zero-knowledge proof supplied by the client.
     * @dev Each wallet can participate only one time.
     */
    function submitSurvey(externalEuint32 payload, bytes calldata proof) external {
        require(!hasParticipated[msg.sender], "Already submitted");

        euint32 answerBlob = FHE.fromExternal(payload, proof);
        encryptedAnswers[msg.sender] = answerBlob;

        // Grant decryption permission to both user and contract logic
        FHE.allow(answerBlob, msg.sender);
        FHE.allowThis(answerBlob);

        hasParticipated[msg.sender] = true;
    }

    /**
     * @notice Check if a specific address has already completed the survey.
     * @param user Address being queried.
     */
    function isCompleted(address user) external view returns (bool) {
        return hasParticipated[user];
    }

    /**
     * @notice Retrieve encrypted survey data for a user.
     * @param user Address of the survey participant.
     * @return Encrypted uint32 payload.
     */
    function getEncryptedSurvey(address user) external view returns (euint32) {
        return encryptedAnswers[user];
    }
}
