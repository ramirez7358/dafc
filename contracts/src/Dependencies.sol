// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

// Verifica imports y compilación de las dependencias previstas, sin contratos de negocio.
import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
