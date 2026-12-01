export const GET_PRODUCTS_QUERY = `
  query GetProducts($first: Int!, $after: String) {
    products(first: $first, after: $after) {
      pageInfo {
        hasNextPage
        endCursor
      }
      nodes {
        id
        title
        descriptionHtml
        status
        tags
        variants(first: 100) {
          nodes {
            id
            sku
            title
            price
            compareAtPrice
            weight
            inventoryQuantity
          }
        }
        createdAt
        updatedAt
      }
    }
  }
`;

export const GET_PRODUCT_QUERY = `
  query GetProduct($id: ID!) {
    product(id: $id) {
      id
      title
      descriptionHtml
      status
      tags
      variants(first: 100) {
        nodes {
          id
          sku
          title
          price
          compareAtPrice
          weight
          inventoryQuantity
        }
      }
      createdAt
      updatedAt
    }
  }
`;

export const UPSERT_PRODUCT_MUTATION = `
  mutation UpsertProduct($input: ProductInput!) {
    productCreate(input: $input) {
      product {
        id
        title
        status
      }
      userErrors {
        field
        message
      }
    }
  }
`;
