targetScope = 'subscription'

@description('Dedicated group for the public tools, independent of the RTI demo.')
param resourceGroupName string = 'rg-frti-planning-tools'

@description('Region for the standalone App Service plan.')
param location string = 'westus3'

resource group 'Microsoft.Resources/resourceGroups@2024-03-01' = {
  name: resourceGroupName
  location: location
  tags: {
    application: 'public-planning-tools'
  }
}

module tools './planning-tools.bicep' = {
  name: 'planning-tools'
  scope: group
  params: {
    location: location
  }
}

output webAppName string = tools.outputs.webAppName
output url string = tools.outputs.url
